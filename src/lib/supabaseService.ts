import { isAnalyticsConsentAllowed } from '../context/CookieConsentContext';
import {
  DEMO_CATEGORIES_SEED,
  DEMO_LINKS_SEED,
  DEMO_MENU_ITEMS_SEED,
  DEMO_PAYMENT_SEED,
  DEMO_RESTAURANT_TEMPLATE,
  getPublicDemoFallback,
  PLAN_CATALOG,
} from './demoData';
import { ADMIN_EMAIL, handleSupabaseError, OperationType, supabase } from './supabase';
import type {
  AdminAlertSettings,
  AdminClickEvent,
  AdminRevenueEvent,
  AdminScanEvent,
  AdminVenueStats,
  DiningTable,
  DirectPayment,
  DirectPaymentMethod,
  DirectPaymentStatus,
  LinkClickEvent,
  MenuCategory,
  MenuItem,
  NfcCard,
  OrderItem,
  PageViewEvent,
  PaymentMethod,
  PaymentReminder,
  PlatformActivity,
  ReminderAudience,
  ReminderChannel,
  ReminderStatus,
  Restaurant,
  RestaurantBundle,
  RestaurantLink,
  RestaurantMember,
  SeatingPreference,
  StaffAssignment,
  Subscription,
  SubscriptionPlan,
  SubscriptionStatus,
  TableOrder,
  TableOrderPaymentMethod,
  TableOrderPaymentStatus,
  TableOrderStatus,
  TableReservation,
  TableReservationStatus,
  TableServiceStatus,
  TrafficSource,
  UserProfile,
  WaiterCall,
  WaiterCallStatus,
} from '../types';
import {
  detectDeviceType,
  getAnonymousVisitorId,
  getTodayDateKey,
  normalizeCurrencySymbol,
  slugify,
  validateAdultBirthDate,
} from './validation';

function toDate(val: unknown): Date | undefined {
  if (!val) return undefined;
  if (val instanceof Date) return val;
  if (typeof val === 'string' || typeof val === 'number') {
    const parsed = new Date(val);
    return Number.isNaN(parsed.getTime()) ? undefined : parsed;
  }
  return undefined;
}

function toDateKey(date?: Date): string {
  const d = date ?? new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function mapRestaurantRow(row: Record<string, unknown>): Restaurant {
  return {
    id: String(row.id ?? ''),
    ownerId: String(row.owner_id ?? ''),
    ownerEmail: row.owner_email ? String(row.owner_email) : undefined,
    slug: String(row.slug ?? ''),
    name: String(row.name ?? ''),
    tagline: row.tagline ? String(row.tagline) : '',
    description: row.description ? String(row.description) : '',
    cuisineType: row.cuisine_type ? String(row.cuisine_type) : '',
    address: row.address ? String(row.address) : '',
    openingHours: row.opening_hours ? String(row.opening_hours) : '',
    phone: row.phone ? String(row.phone) : '',
    contactEmail: row.contact_email ? String(row.contact_email) : '',
    logoUrl: row.logo_url ? String(row.logo_url) : '',
    bannerUrl: row.banner_url ? String(row.banner_url) : '',
    pdfMenuUrl: row.pdf_menu_url ? String(row.pdf_menu_url) : '',
    pdfMenuName: row.pdf_menu_name ? String(row.pdf_menu_name) : '',
    instagramUrl: row.instagram_url ? String(row.instagram_url) : '',
    whatsappNumber: row.whatsapp_number ? String(row.whatsapp_number) : '',
    websiteUrl: row.website_url ? String(row.website_url) : '',
    googleMapsUrl: row.google_maps_url ? String(row.google_maps_url) : '',
    currencySymbol: normalizeCurrencySymbol(
      row.currency_symbol ? String(row.currency_symbol) : undefined
    ),
    isActive: Boolean(row.is_active),
    theme: (row.theme as Restaurant['theme']) ?? DEMO_RESTAURANT_TEMPLATE.theme,
    createdAt: toDate(row.created_at),
    updatedAt: toDate(row.updated_at),
  };
}

function mapLinkRow(row: Record<string, unknown>): RestaurantLink {
  return {
    id: String(row.id ?? ''),
    type: (row.type as RestaurantLink['type']) ?? 'custom',
    title: String(row.title ?? ''),
    subtitle: row.subtitle ? String(row.subtitle) : '',
    url: String(row.url ?? ''),
    icon: String(row.icon ?? 'ExternalLink'),
    customIconUrl: row.custom_icon_url ? String(row.custom_icon_url) : '',
    cardStyle: (row.card_style as RestaurantLink['cardStyle']) ?? 'default',
    prefillMessage: row.prefill_message ? String(row.prefill_message) : '',
    enabled: Boolean(row.enabled),
    sortOrder: Number(row.sort_order ?? 0),
    createdAt: toDate(row.created_at),
    updatedAt: toDate(row.updated_at),
  };
}

function mapCategoryRow(row: Record<string, unknown>): MenuCategory {
  return {
    id: String(row.id ?? ''),
    name: String(row.name ?? ''),
    description: row.description ? String(row.description) : '',
    sortOrder: Number(row.sort_order ?? 0),
    isActive: Boolean(row.is_active),
    createdAt: toDate(row.created_at),
    updatedAt: toDate(row.updated_at),
  };
}

function mapMenuItemRow(row: Record<string, unknown>): MenuItem {
  return {
    id: String(row.id ?? ''),
    categoryId: String(row.category_id ?? ''),
    name: String(row.name ?? ''),
    description: row.description ? String(row.description) : '',
    price: Number(row.price ?? 0),
    imageUrl: row.image_url ? String(row.image_url) : '',
    dietary: (row.dietary as MenuItem['dietary']) ?? 'veg',
    available: Boolean(row.available),
    featured: Boolean(row.featured),
    sortOrder: Number(row.sort_order ?? 0),
    createdAt: toDate(row.created_at),
    updatedAt: toDate(row.updated_at),
  };
}

function mapDiningTableRow(row: Record<string, unknown>): DiningTable {
  return {
    id: String(row.id ?? ''),
    tableNumber: String(row.table_number ?? ''),
    label: String(row.label ?? ''),
    code: String(row.code ?? ''),
    zone: row.zone ? String(row.zone) : '',
    seats: Number(row.seats ?? 4),
    status: (row.status as TableServiceStatus) ?? 'available',
    isActive: Boolean(row.is_active),
    notes: row.notes ? String(row.notes) : '',
    createdAt: toDate(row.created_at),
    updatedAt: toDate(row.updated_at),
  };
}

function mapStaffAssignmentRow(row: Record<string, unknown>): StaffAssignment {
  return {
    id: String(row.id ?? ''),
    restaurantId: String(row.restaurant_id ?? ''),
    restaurantName: String(row.restaurant_name ?? ''),
    restaurantSlug: String(row.restaurant_slug ?? ''),
    ownerId: String(row.owner_id ?? ''),
    staffEmail: String(row.staff_email ?? ''),
    staffName: String(row.staff_name ?? ''),
    staffUid: row.staff_uid ? String(row.staff_uid) : undefined,
    role: 'staff',
    isActive: row.is_active === undefined ? true : Boolean(row.is_active),
    createdAt: toDate(row.created_at),
    updatedAt: toDate(row.updated_at),
  };
}

function mapSubscriptionRow(row: Record<string, unknown>): Subscription {
  const plan: SubscriptionPlan =
    row.plan === 'enterprise' ? 'enterprise' : row.plan === 'pro' ? 'pro' : 'starter';
  const rawMonthly = Number(row.monthly_price ?? 0);
  const monthlyPrice =
    !Number.isFinite(rawMonthly) ||
    rawMonthly <= 0 ||
    rawMonthly === 19 ||
    rawMonthly === 49 ||
    rawMonthly === 149 ||
    rawMonthly === 3999 ||
    rawMonthly === 9999
      ? PLAN_CATALOG[plan].price
      : rawMonthly;
  const requestedPlan: SubscriptionPlan | undefined =
    row.requested_plan === 'enterprise' ||
    row.requested_plan === 'pro' ||
    row.requested_plan === 'starter'
      ? row.requested_plan
      : undefined;

  return {
    restaurantId: String(row.restaurant_id ?? ''),
    ownerId: String(row.owner_id ?? ''),
    plan,
    requestedPlan,
    requestNote: row.request_note ? String(row.request_note) : undefined,
    requestedAt: toDate(row.requested_at),
    status: (row.status as SubscriptionStatus) ?? 'pending_approval',
    nfcCardLimit: Number(row.nfc_card_limit ?? 10),
    monthlyPrice,
    dueDate: row.due_date ? String(row.due_date) : '',
    updatedAt: toDate(row.updated_at),
  };
}

function mapReminderRow(row: Record<string, unknown>): PaymentReminder {
  return {
    id: String(row.id ?? ''),
    restaurantId: String(row.restaurant_id ?? ''),
    restaurantName: String(row.restaurant_name ?? ''),
    ownerId: String(row.owner_id ?? ''),
    ownerEmail: String(row.owner_email ?? ''),
    ownerPhone: row.owner_phone ? String(row.owner_phone) : '',
    adminEmail: String(row.admin_email ?? ADMIN_EMAIL),
    amountDue: Number(row.amount_due ?? 0),
    dueDate: row.due_date ? String(row.due_date) : '',
    channel: (row.channel as ReminderChannel) ?? 'in_app',
    audience: (row.audience as ReminderAudience) ?? 'both',
    message: String(row.message ?? ''),
    status: (row.status as ReminderStatus) ?? 'unread',
    sentByUid: String(row.sent_by_uid ?? ''),
    sentByEmail: String(row.sent_by_email ?? ''),
    createdAt: toDate(row.created_at),
    acknowledgedAt: toDate(row.acknowledged_at),
  };
}

function mapWaiterCallRow(row: Record<string, unknown>): WaiterCall {
  return {
    id: String(row.id ?? ''),
    tableNumber: String(row.table_number ?? ''),
    reason: String(row.reason ?? 'Need Assistance'),
    note: row.note ? String(row.note) : '',
    status: (row.status as WaiterCallStatus) ?? 'pending',
    visitorId: String(row.visitor_id ?? ''),
    createdAt: toDate(row.created_at),
    updatedAt: toDate(row.updated_at),
  };
}

function mapTableOrderRow(row: Record<string, unknown>): TableOrder {
  const rawItems = Array.isArray(row.items) ? row.items : [];
  const items: OrderItem[] = rawItems.map((it: Record<string, unknown>) => ({
    itemId: String(it.itemId ?? ''),
    name: String(it.name ?? ''),
    price: Number(it.price ?? 0),
    quantity: Number(it.quantity ?? 1),
  }));
  return {
    id: String(row.id ?? ''),
    tableNumber: String(row.table_number ?? ''),
    guestName: row.guest_name ? String(row.guest_name) : '',
    items,
    totalAmount: Number(row.total_amount ?? 0),
    notes: row.notes ? String(row.notes) : '',
    status: (row.status as TableOrderStatus) ?? 'pending',
    paymentStatus: (row.payment_status as TableOrderPaymentStatus) ?? 'unpaid',
    paymentMethod: (row.payment_method as TableOrderPaymentMethod) ?? 'none',
    paymentRef: row.payment_ref ? String(row.payment_ref) : '',
    visitorId: String(row.visitor_id ?? ''),
    createdAt: toDate(row.created_at),
    updatedAt: toDate(row.updated_at),
  };
}

function mapDirectPaymentRow(row: Record<string, unknown>): DirectPayment {
  return {
    id: String(row.id ?? ''),
    tableNumber: String(row.table_number ?? ''),
    orderId: row.order_id ? String(row.order_id) : '',
    amount: Number(row.amount ?? 0),
    method: (row.method as DirectPaymentMethod) ?? 'upi_app',
    referenceId: row.reference_id ? String(row.reference_id) : '',
    note: row.note ? String(row.note) : '',
    status: (row.status as DirectPaymentStatus) ?? 'submitted',
    visitorId: String(row.visitor_id ?? ''),
    createdAt: toDate(row.created_at),
    updatedAt: toDate(row.updated_at),
  };
}

function mapReservationRow(row: Record<string, unknown>): TableReservation {
  return {
    id: String(row.id ?? ''),
    reservationDate: String(row.reservation_date ?? ''),
    timeSlot: String(row.time_slot ?? ''),
    partySize: Number(row.party_size ?? 2),
    guestName: String(row.guest_name ?? ''),
    guestPhone: String(row.guest_phone ?? ''),
    seatingPreference: (row.seating_preference as SeatingPreference) ?? 'any',
    notes: row.notes ? String(row.notes) : '',
    assignedTable: row.assigned_table ? String(row.assigned_table) : '',
    status: (row.status as TableReservationStatus) ?? 'pending',
    visitorId: String(row.visitor_id ?? ''),
    createdAt: toDate(row.created_at),
    updatedAt: toDate(row.updated_at),
  };
}

export async function syncUserProfile(params: {
  uid: string;
  email: string;
  displayName: string;
  photoURL?: string | null;
  dateOfBirth?: string;
}): Promise<UserProfile> {
  const path = `profiles/${params.uid}`;
  const submittedDob = params.dateOfBirth?.trim();
  let validatedSubmittedDob: string | undefined;

  if (submittedDob) {
    const check = validateAdultBirthDate(submittedDob);
    if (!check.valid) throw new Error('AGE_VERIFICATION_REQUIRED');
    if (!check.isAdult) throw new Error('MINOR_ACCOUNT_BLOCKED');
    validatedSubmittedDob = submittedDob;
  }

  try {
    const { data: existing, error: fetchError } = await supabase
      .from('profiles')
      .select('*')
      .eq('uid', params.uid)
      .maybeSingle();

    if (fetchError) throw fetchError;

    const isBootstrapAdmin = params.email.toLowerCase() === ADMIN_EMAIL.toLowerCase();

    if (!existing) {
      if (!validatedSubmittedDob) throw new Error('AGE_VERIFICATION_REQUIRED');
      const role = isBootstrapAdmin ? 'admin' : 'owner';
      const displayName = params.displayName || params.email.split('@')[0];
      const photoUrl = params.photoURL || '';

      const { error: insertError } = await supabase.from('profiles').insert({
        uid: params.uid,
        email: params.email,
        display_name: displayName,
        photo_url: photoUrl,
        role,
        date_of_birth: validatedSubmittedDob,
        age_verified: true,
      });
      if (insertError) throw insertError;

      return {
        uid: params.uid,
        email: params.email,
        displayName,
        photoURL: photoUrl,
        role,
        dateOfBirth: validatedSubmittedDob,
        ageVerified: true,
      };
    }

    const currentRole = isBootstrapAdmin
      ? 'admin'
      : ((existing.role as 'owner' | 'admin') || 'owner');
    const nextDisplayName =
      params.displayName || String(existing.display_name || '') || params.email.split('@')[0];
    const nextPhoto = params.photoURL || String(existing.photo_url || '');
    const storedDob =
      typeof existing.date_of_birth === 'string' && existing.date_of_birth.trim()
        ? existing.date_of_birth.trim()
        : undefined;

    if (storedDob) {
      const storedCheck = validateAdultBirthDate(storedDob);
      if (!storedCheck.valid || !storedCheck.isAdult || existing.age_verified === false) {
        throw new Error('MINOR_ACCOUNT_BLOCKED');
      }
    }

    const effectiveDob = storedDob || validatedSubmittedDob;
    if (!effectiveDob) {
      return {
        uid: params.uid,
        email: params.email,
        displayName: nextDisplayName,
        photoURL: nextPhoto,
        role: currentRole,
        ageVerified: false,
        createdAt: toDate(existing.created_at),
        updatedAt: toDate(existing.updated_at),
      };
    }

    const needsUpdate =
      existing.email !== params.email ||
      existing.display_name !== nextDisplayName ||
      existing.photo_url !== nextPhoto ||
      (!storedDob && Boolean(effectiveDob)) ||
      existing.age_verified !== true;

    if (needsUpdate) {
      const { error: updateErr } = await supabase
        .from('profiles')
        .update({
          email: params.email,
          display_name: nextDisplayName,
          photo_url: nextPhoto,
          ...(storedDob ? {} : { date_of_birth: effectiveDob }),
          age_verified: true,
        })
        .eq('uid', params.uid);
      if (updateErr) throw updateErr;
    }

    return {
      uid: params.uid,
      email: params.email,
      displayName: nextDisplayName,
      photoURL: nextPhoto,
      role: currentRole,
      dateOfBirth: effectiveDob,
      ageVerified: true,
      createdAt: toDate(existing.created_at),
      updatedAt: toDate(existing.updated_at),
    };
  } catch (error) {
    if (
      error instanceof Error &&
      (error.message === 'MINOR_ACCOUNT_BLOCKED' || error.message === 'AGE_VERIFICATION_REQUIRED')
    ) {
      throw error;
    }
    handleSupabaseError(error, OperationType.WRITE, path);
  }
}

export async function checkIsAdmin(uid: string, email?: string | null): Promise<boolean> {
  if (email && email.toLowerCase() === ADMIN_EMAIL.toLowerCase()) return true;
  try {
    const { data, error } = await supabase
      .from('admins')
      .select('uid')
      .eq('uid', uid)
      .maybeSingle();
    if (error) return false;
    return Boolean(data);
  } catch {
    return false;
  }
}

export async function logPlatformActivity(params: {
  actorUid: string;
  actorEmail: string;
  action: string;
  targetName: string;
  restaurantId?: string;
}): Promise<void> {
  try {
    await supabase.from('platform_activity').insert({
      actor_uid: params.actorUid,
      actor_email: params.actorEmail,
      action: params.action.slice(0, 80),
      target_name: params.targetName.slice(0, 140),
      restaurant_id: params.restaurantId || null,
    });
  } catch (err) {
    console.warn('Non-blocking activity log error:', err);
  }
}

export async function isSlugAvailable(slug: string, excludeRestaurantId?: string): Promise<boolean> {
  const clean = slugify(slug);
  if (clean.length < 2) return false;
  try {
    const { data, error } = await supabase
      .from('slugs')
      .select('restaurant_id')
      .eq('slug', clean)
      .maybeSingle();
    if (error) throw error;
    if (!data) return true;
    return Boolean(excludeRestaurantId && data.restaurant_id === excludeRestaurantId);
  } catch (error) {
    handleSupabaseError(error, OperationType.GET, `slugs/${clean}`);
  }
}

export async function getOwnerRestaurants(ownerId: string): Promise<Restaurant[]> {
  try {
    const { data, error } = await supabase
      .from('restaurants')
      .select('*')
      .eq('owner_id', ownerId)
      .order('created_at', { ascending: false })
      .limit(25);
    if (error) throw error;
    return (data ?? []).map(mapRestaurantRow);
  } catch (error) {
    handleSupabaseError(error, OperationType.LIST, 'restaurants');
  }
}

export async function createRestaurantWithStarterData(params: {
  ownerId: string;
  ownerEmail: string;
  ownerName: string;
  name: string;
  slug: string;
  cuisineType?: string;
  address?: string;
  phone?: string;
  seedDemoMenu?: boolean;
  requestedPlan?: SubscriptionPlan;
  requestNote?: string;
}): Promise<Restaurant> {
  const cleanSlug = slugify(params.slug || params.name);
  if (cleanSlug.length < 2) {
    throw new Error('URL slug must be at least 2 characters (letters, numbers, hyphens).');
  }

  const available = await isSlugAvailable(cleanSlug);
  if (!available) {
    throw new Error(`The URL "/r/${cleanSlug}" is already taken. Try a different slug.`);
  }

  const requestedPlan: SubscriptionPlan =
    params.requestedPlan === 'enterprise'
      ? 'enterprise'
      : params.requestedPlan === 'pro'
      ? 'pro'
      : 'starter';
  const cleanRequestNote = params.requestNote?.trim().slice(0, 300) || null;

  try {
    const { data: createdRest, error: restErr } = await supabase
      .from('restaurants')
      .insert({
        owner_id: params.ownerId,
        owner_email: params.ownerEmail,
        slug: cleanSlug,
        name: params.name.trim().slice(0, 120),
        tagline: params.seedDemoMenu ? DEMO_RESTAURANT_TEMPLATE.tagline : 'Freshly prepared every day',
        description: params.seedDemoMenu
          ? DEMO_RESTAURANT_TEMPLATE.description
          : `Welcome to ${params.name.trim()}. Browse our digital menu, leave a review, or connect with our team.`,
        cuisine_type: (
          params.cuisineType ||
          (params.seedDemoMenu ? DEMO_RESTAURANT_TEMPLATE.cuisineType : 'Restaurant & Café')
        ).slice(0, 80),
        address: (params.address || (params.seedDemoMenu ? DEMO_RESTAURANT_TEMPLATE.address : '')).slice(0, 300),
        opening_hours: DEMO_RESTAURANT_TEMPLATE.openingHours,
        phone: (params.phone || (params.seedDemoMenu ? DEMO_RESTAURANT_TEMPLATE.phone : '')).slice(0, 40),
        contact_email: params.ownerEmail,
        logo_url: '',
        banner_url: DEMO_RESTAURANT_TEMPLATE.bannerUrl,
        pdf_menu_url: '',
        pdf_menu_name: '',
        instagram_url: '',
        whatsapp_number: (params.phone || '').slice(0, 40),
        website_url: '',
        google_maps_url: '',
        currency_symbol: '₹',
        is_active: false,
        theme: DEMO_RESTAURANT_TEMPLATE.theme,
      })
      .select('*')
      .single();

    if (restErr || !createdRest) throw restErr || new Error('Failed to create restaurant');
    const restaurantId = String(createdRest.id);

    await Promise.all([
      supabase.from('slugs').insert({
        slug: cleanSlug,
        restaurant_id: restaurantId,
        owner_id: params.ownerId,
        is_active: false,
      }),
      supabase.from('subscriptions').insert({
        restaurant_id: restaurantId,
        owner_id: params.ownerId,
        plan: 'starter',
        requested_plan: requestedPlan,
        request_note: cleanRequestNote,
        requested_at: new Date().toISOString(),
        status: 'pending_approval',
        nfc_card_limit: PLAN_CATALOG.starter.nfcCardLimit,
        monthly_price: PLAN_CATALOG.starter.price,
      }),
      supabase.from('restaurant_members').insert({
        restaurant_id: restaurantId,
        uid: params.ownerId,
        email: params.ownerEmail,
        name: params.ownerName || params.ownerEmail.split('@')[0],
        role: 'owner',
      }),
      supabase.from('payment_methods').insert({
        id: 'upi-primary',
        restaurant_id: restaurantId,
        type: 'upi',
        upi_id: params.seedDemoMenu ? `${cleanSlug.replace(/-/g, '')}@okaxis` : '',
        merchant_name: params.name.trim().slice(0, 120),
        qr_image_url: DEMO_PAYMENT_SEED.qrImageUrl || '',
        instructions: DEMO_PAYMENT_SEED.instructions || '',
        is_active: Boolean(DEMO_PAYMENT_SEED.isActive),
      }),
      supabase.from('restaurant_links').insert(
        DEMO_LINKS_SEED.map((link) => ({
          restaurant_id: restaurantId,
          type: link.type,
          title: link.title,
          subtitle: link.subtitle || '',
          url: link.type === 'call' || link.type === 'whatsapp' ? params.phone || link.url : link.url,
          icon: link.icon,
          custom_icon_url: link.customIconUrl || '',
          card_style: link.cardStyle,
          prefill_message: link.prefillMessage || '',
          enabled: link.enabled,
          sort_order: link.sortOrder,
        }))
      ),
      supabase.from('nfc_cards').insert([
        {
          restaurant_id: restaurantId,
          code: 'table-01',
          label: 'Table 01 Stand',
          location_tag: 'Main Dining Room',
          source_type: 'nfc',
          is_active: true,
        },
        {
          restaurant_id: restaurantId,
          code: 'counter-qr',
          label: 'Front Counter QR',
          location_tag: 'Host Desk',
          source_type: 'qr',
          is_active: true,
        },
      ]),
      supabase.from('dining_tables').insert([
        { restaurant_id: restaurantId, table_number: '01', label: 'Table 01', code: 'table-01', zone: 'Main Dining Room', seats: 4, status: 'available', is_active: true, notes: '' },
        { restaurant_id: restaurantId, table_number: '02', label: 'Table 02', code: 'table-02', zone: 'Main Dining Room', seats: 4, status: 'occupied', is_active: true, notes: '' },
        { restaurant_id: restaurantId, table_number: '03', label: 'Table 03', code: 'table-03', zone: 'Window Booth', seats: 2, status: 'available', is_active: true, notes: '' },
        { restaurant_id: restaurantId, table_number: '04', label: 'Table 04', code: 'table-04', zone: 'Outdoor Patio', seats: 6, status: 'reserved', is_active: true, notes: '' },
      ]),
    ]);

    if (params.seedDemoMenu) {
      const { data: insertedCats } = await supabase
        .from('menu_categories')
        .insert(
          DEMO_CATEGORIES_SEED.map((cat) => ({
            restaurant_id: restaurantId,
            name: cat.name,
            description: cat.description,
            sort_order: cat.sortOrder,
            is_active: true,
          }))
        )
        .select('id, name');

      const catIdMap: Record<string, string> = {};
      DEMO_CATEGORIES_SEED.forEach((seedCat) => {
        const match = (insertedCats ?? []).find((c) => c.name === seedCat.name);
        if (match) catIdMap[seedCat.key] = String(match.id);
      });

      const itemsToInsert = DEMO_MENU_ITEMS_SEED.filter((i) => Boolean(catIdMap[i.categoryKey])).map((item) => ({
        restaurant_id: restaurantId,
        category_id: catIdMap[item.categoryKey],
        name: item.name,
        description: item.description,
        price: item.price,
        image_url: item.imageUrl || '',
        dietary: item.dietary,
        available: item.available,
        featured: Boolean(item.featured),
        sort_order: item.sortOrder,
      }));

      if (itemsToInsert.length > 0) {
        await supabase.from('menu_items').insert(itemsToInsert);
      }
    }

    void logPlatformActivity({
      actorUid: params.ownerId,
      actorEmail: params.ownerEmail,
      action: 'Created restaurant page',
      targetName: `${params.name.trim()} (/r/${cleanSlug})`,
      restaurantId,
    });

    return mapRestaurantRow(createdRest);
  } catch (error) {
    handleSupabaseError(error, OperationType.CREATE, 'restaurants');
  }
}

export async function updateRestaurant(
  restaurantId: string,
  patch: Partial<Omit<Restaurant, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>>,
  previousSlug?: string,
  ownerId?: string
): Promise<void> {
  const path = `restaurants/${restaurantId}`;
  try {
    const dbPatch: Record<string, unknown> = {};
    if (patch.name !== undefined) dbPatch.name = patch.name;
    if (patch.tagline !== undefined) dbPatch.tagline = patch.tagline;
    if (patch.description !== undefined) dbPatch.description = patch.description;
    if (patch.cuisineType !== undefined) dbPatch.cuisine_type = patch.cuisineType;
    if (patch.address !== undefined) dbPatch.address = patch.address;
    if (patch.openingHours !== undefined) dbPatch.opening_hours = patch.openingHours;
    if (patch.phone !== undefined) dbPatch.phone = patch.phone;
    if (patch.contactEmail !== undefined) dbPatch.contact_email = patch.contactEmail;
    if (patch.logoUrl !== undefined) dbPatch.logo_url = patch.logoUrl;
    if (patch.bannerUrl !== undefined) dbPatch.banner_url = patch.bannerUrl;
    if (patch.pdfMenuUrl !== undefined) dbPatch.pdf_menu_url = patch.pdfMenuUrl;
    if (patch.pdfMenuName !== undefined) dbPatch.pdf_menu_name = patch.pdfMenuName;
    if (patch.instagramUrl !== undefined) dbPatch.instagram_url = patch.instagramUrl;
    if (patch.whatsappNumber !== undefined) dbPatch.whatsapp_number = patch.whatsappNumber;
    if (patch.websiteUrl !== undefined) dbPatch.website_url = patch.websiteUrl;
    if (patch.googleMapsUrl !== undefined) dbPatch.google_maps_url = patch.googleMapsUrl;
    if (patch.currencySymbol !== undefined) dbPatch.currency_symbol = patch.currencySymbol;
    if (patch.isActive !== undefined) dbPatch.is_active = patch.isActive;
    if (patch.theme !== undefined) dbPatch.theme = patch.theme;

    if (patch.slug && previousSlug && patch.slug !== previousSlug) {
      const nextSlug = slugify(patch.slug);
      const avail = await isSlugAvailable(nextSlug, restaurantId);
      if (!avail) throw new Error(`Slug "/r/${nextSlug}" is already in use.`);

      let resolvedOwnerId = ownerId;
      let resolvedActive = patch.isActive;
      if (!resolvedOwnerId || typeof resolvedActive !== 'boolean') {
        const { data: existingRest } = await supabase
          .from('restaurants')
          .select('owner_id, is_active')
          .eq('id', restaurantId)
          .maybeSingle();
        if (existingRest) {
          if (!resolvedOwnerId) resolvedOwnerId = String(existingRest.owner_id || '');
          if (typeof resolvedActive !== 'boolean') resolvedActive = Boolean(existingRest.is_active);
        }
      }
      if (!resolvedOwnerId) throw new Error('Unable to verify restaurant ownership for slug update.');

      dbPatch.slug = nextSlug;
      const { error: upErr } = await supabase.from('restaurants').update(dbPatch).eq('id', restaurantId);
      if (upErr) throw upErr;

      await supabase.from('slugs').upsert({
        slug: nextSlug,
        restaurant_id: restaurantId,
        owner_id: resolvedOwnerId,
        is_active: resolvedActive ?? false,
      });
      await supabase.from('slugs').delete().eq('slug', previousSlug);
      return;
    }

    const { error } = await supabase.from('restaurants').update(dbPatch).eq('id', restaurantId);
    if (error) throw error;

    if (typeof patch.isActive === 'boolean' && previousSlug) {
      await supabase
        .from('slugs')
        .update({ is_active: patch.isActive })
        .eq('slug', previousSlug);
    }
  } catch (error) {
    if (error instanceof Error && error.message.includes('already in use')) throw error;
    handleSupabaseError(error, OperationType.UPDATE, path);
  }
}

export async function deleteRestaurant(restaurantId: string, slug: string): Promise<void> {
  try {
    await supabase.from('slugs').delete().eq('slug', slug);
    const { error } = await supabase.from('restaurants').delete().eq('id', restaurantId);
    if (error) throw error;
  } catch (error) {
    handleSupabaseError(error, OperationType.DELETE, `restaurants/${restaurantId}`);
  }
}

export async function getPublicRestaurantBySlug(slug: string): Promise<RestaurantBundle | null> {
  const clean = slugify(slug);
  if (!clean) return null;

  try {
    const { data: slugRow, error: slugErr } = await supabase
      .from('slugs')
      .select('restaurant_id')
      .eq('slug', clean)
      .maybeSingle();

    if (slugErr || !slugRow) return getPublicDemoFallback(clean);

    const restaurantId = String(slugRow.restaurant_id);
    const { data: restRow, error: restErr } = await supabase
      .from('restaurants')
      .select('*')
      .eq('id', restaurantId)
      .maybeSingle();

    if (restErr || !restRow) return getPublicDemoFallback(clean);

    const restaurant = mapRestaurantRow(restRow);
    if (!restaurant.isActive) {
      return {
        restaurant,
        links: [],
        categories: [],
        menuItems: [],
        paymentMethod: null,
      };
    }

    const [links, categories, menuItems, paymentMethod] = await Promise.all([
      getRestaurantLinks(restaurantId),
      getMenuCategories(restaurantId),
      getMenuItems(restaurantId),
      getPaymentMethod(restaurantId),
    ]);

    return {
      restaurant,
      links: links.filter((l) => l.enabled),
      categories: categories.filter((c) => c.isActive),
      menuItems,
      paymentMethod,
      isDemoFallback: false,
    };
  } catch (error) {
    const fallback = getPublicDemoFallback(clean);
    if (fallback) return fallback;
    console.error('Error loading public restaurant:', error);
    return null;
  }
}

export async function getRestaurantLinks(restaurantId: string): Promise<RestaurantLink[]> {
  try {
    const { data, error } = await supabase
      .from('restaurant_links')
      .select('*')
      .eq('restaurant_id', restaurantId)
      .order('sort_order', { ascending: true })
      .limit(100);
    if (error) throw error;
    return (data ?? []).map(mapLinkRow);
  } catch (error) {
    handleSupabaseError(error, OperationType.LIST, `restaurants/${restaurantId}/links`);
  }
}

export async function createRestaurantLink(
  restaurantId: string,
  input: Omit<RestaurantLink, 'id' | 'createdAt' | 'updatedAt'>
): Promise<RestaurantLink> {
  try {
    const { data, error } = await supabase
      .from('restaurant_links')
      .insert({
        restaurant_id: restaurantId,
        type: input.type,
        title: input.title,
        subtitle: input.subtitle || '',
        url: input.url || '',
        icon: input.icon || 'ExternalLink',
        custom_icon_url: input.customIconUrl || '',
        card_style: input.cardStyle || 'default',
        prefill_message: input.prefillMessage || '',
        enabled: Boolean(input.enabled),
        sort_order: Number(input.sortOrder ?? 0),
      })
      .select('*')
      .single();
    if (error || !data) throw error;
    return mapLinkRow(data);
  } catch (error) {
    handleSupabaseError(error, OperationType.CREATE, `restaurants/${restaurantId}/links`);
  }
}

export async function updateRestaurantLink(
  restaurantId: string,
  linkId: string,
  patch: Partial<Omit<RestaurantLink, 'id' | 'createdAt' | 'updatedAt'>>
): Promise<void> {
  try {
    const dbPatch: Record<string, unknown> = {};
    if (patch.type !== undefined) dbPatch.type = patch.type;
    if (patch.title !== undefined) dbPatch.title = patch.title;
    if (patch.subtitle !== undefined) dbPatch.subtitle = patch.subtitle;
    if (patch.url !== undefined) dbPatch.url = patch.url;
    if (patch.icon !== undefined) dbPatch.icon = patch.icon;
    if (patch.customIconUrl !== undefined) dbPatch.custom_icon_url = patch.customIconUrl;
    if (patch.cardStyle !== undefined) dbPatch.card_style = patch.cardStyle;
    if (patch.prefillMessage !== undefined) dbPatch.prefill_message = patch.prefillMessage;
    if (patch.enabled !== undefined) dbPatch.enabled = patch.enabled;
    if (patch.sortOrder !== undefined) dbPatch.sort_order = patch.sortOrder;

    const { error } = await supabase
      .from('restaurant_links')
      .update(dbPatch)
      .eq('id', linkId)
      .eq('restaurant_id', restaurantId);
    if (error) throw error;
  } catch (error) {
    handleSupabaseError(error, OperationType.UPDATE, `restaurants/${restaurantId}/links/${linkId}`);
  }
}

export async function deleteRestaurantLink(restaurantId: string, linkId: string): Promise<void> {
  try {
    const { error } = await supabase
      .from('restaurant_links')
      .delete()
      .eq('id', linkId)
      .eq('restaurant_id', restaurantId);
    if (error) throw error;
  } catch (error) {
    handleSupabaseError(error, OperationType.DELETE, `restaurants/${restaurantId}/links/${linkId}`);
  }
}

export async function reorderRestaurantLinks(
  restaurantId: string,
  orderedIds: string[]
): Promise<void> {
  try {
    await Promise.all(
      orderedIds.map((id, index) =>
        supabase
          .from('restaurant_links')
          .update({ sort_order: index })
          .eq('id', id)
          .eq('restaurant_id', restaurantId)
      )
    );
  } catch (error) {
    handleSupabaseError(error, OperationType.UPDATE, `restaurants/${restaurantId}/links`);
  }
}

export async function getMenuCategories(restaurantId: string): Promise<MenuCategory[]> {
  try {
    const { data, error } = await supabase
      .from('menu_categories')
      .select('*')
      .eq('restaurant_id', restaurantId)
      .order('sort_order', { ascending: true })
      .limit(50);
    if (error) throw error;
    return (data ?? []).map(mapCategoryRow);
  } catch (error) {
    handleSupabaseError(error, OperationType.LIST, `restaurants/${restaurantId}/menuCategories`);
  }
}

export async function createMenuCategory(
  restaurantId: string,
  input: Omit<MenuCategory, 'id' | 'createdAt' | 'updatedAt'>
): Promise<MenuCategory> {
  try {
    const { data, error } = await supabase
      .from('menu_categories')
      .insert({
        restaurant_id: restaurantId,
        name: input.name,
        description: input.description || '',
        sort_order: Number(input.sortOrder ?? 0),
        is_active: Boolean(input.isActive),
      })
      .select('*')
      .single();
    if (error || !data) throw error;
    return mapCategoryRow(data);
  } catch (error) {
    handleSupabaseError(error, OperationType.CREATE, `restaurants/${restaurantId}/menuCategories`);
  }
}

export async function updateMenuCategory(
  restaurantId: string,
  categoryId: string,
  patch: Partial<Omit<MenuCategory, 'id' | 'createdAt' | 'updatedAt'>>
): Promise<void> {
  try {
    const dbPatch: Record<string, unknown> = {};
    if (patch.name !== undefined) dbPatch.name = patch.name;
    if (patch.description !== undefined) dbPatch.description = patch.description;
    if (patch.sortOrder !== undefined) dbPatch.sort_order = patch.sortOrder;
    if (patch.isActive !== undefined) dbPatch.is_active = patch.isActive;

    const { error } = await supabase
      .from('menu_categories')
      .update(dbPatch)
      .eq('id', categoryId)
      .eq('restaurant_id', restaurantId);
    if (error) throw error;
  } catch (error) {
    handleSupabaseError(error, OperationType.UPDATE, `menuCategories/${categoryId}`);
  }
}

export async function deleteMenuCategory(restaurantId: string, categoryId: string): Promise<void> {
  try {
    const { error } = await supabase
      .from('menu_categories')
      .delete()
      .eq('id', categoryId)
      .eq('restaurant_id', restaurantId);
    if (error) throw error;
  } catch (error) {
    handleSupabaseError(error, OperationType.DELETE, `menuCategories/${categoryId}`);
  }
}

export async function getMenuItems(restaurantId: string): Promise<MenuItem[]> {
  try {
    const { data, error } = await supabase
      .from('menu_items')
      .select('*')
      .eq('restaurant_id', restaurantId)
      .order('sort_order', { ascending: true })
      .limit(200);
    if (error) throw error;
    return (data ?? []).map(mapMenuItemRow);
  } catch (error) {
    handleSupabaseError(error, OperationType.LIST, `restaurants/${restaurantId}/menuItems`);
  }
}

export async function createMenuItem(
  restaurantId: string,
  input: Omit<MenuItem, 'id' | 'createdAt' | 'updatedAt'>
): Promise<MenuItem> {
  try {
    const { data, error } = await supabase
      .from('menu_items')
      .insert({
        restaurant_id: restaurantId,
        category_id: input.categoryId,
        name: input.name,
        description: input.description || '',
        price: Number(input.price),
        image_url: input.imageUrl || '',
        dietary: input.dietary || 'veg',
        available: Boolean(input.available),
        featured: Boolean(input.featured),
        sort_order: Number(input.sortOrder ?? 0),
      })
      .select('*')
      .single();
    if (error || !data) throw error;
    return mapMenuItemRow(data);
  } catch (error) {
    handleSupabaseError(error, OperationType.CREATE, `restaurants/${restaurantId}/menuItems`);
  }
}

export async function updateMenuItem(
  restaurantId: string,
  itemId: string,
  patch: Partial<Omit<MenuItem, 'id' | 'createdAt' | 'updatedAt'>>
): Promise<void> {
  try {
    const dbPatch: Record<string, unknown> = {};
    if (patch.categoryId !== undefined) dbPatch.category_id = patch.categoryId;
    if (patch.name !== undefined) dbPatch.name = patch.name;
    if (patch.description !== undefined) dbPatch.description = patch.description;
    if (patch.price !== undefined) dbPatch.price = Number(patch.price);
    if (patch.imageUrl !== undefined) dbPatch.image_url = patch.imageUrl;
    if (patch.dietary !== undefined) dbPatch.dietary = patch.dietary;
    if (patch.available !== undefined) dbPatch.available = patch.available;
    if (patch.featured !== undefined) dbPatch.featured = patch.featured;
    if (patch.sortOrder !== undefined) dbPatch.sort_order = patch.sortOrder;

    const { error } = await supabase
      .from('menu_items')
      .update(dbPatch)
      .eq('id', itemId)
      .eq('restaurant_id', restaurantId);
    if (error) throw error;
  } catch (error) {
    handleSupabaseError(error, OperationType.UPDATE, `menuItems/${itemId}`);
  }
}

export async function deleteMenuItem(restaurantId: string, itemId: string): Promise<void> {
  try {
    const { error } = await supabase
      .from('menu_items')
      .delete()
      .eq('id', itemId)
      .eq('restaurant_id', restaurantId);
    if (error) throw error;
  } catch (error) {
    handleSupabaseError(error, OperationType.DELETE, `menuItems/${itemId}`);
  }
}

export async function reorderMenuItems(restaurantId: string, orderedIds: string[]): Promise<void> {
  try {
    await Promise.all(
      orderedIds.map((id, idx) =>
        supabase
          .from('menu_items')
          .update({ sort_order: idx })
          .eq('id', id)
          .eq('restaurant_id', restaurantId)
      )
    );
  } catch (error) {
    handleSupabaseError(error, OperationType.UPDATE, `restaurants/${restaurantId}/menuItems`);
  }
}

export async function getPaymentMethod(restaurantId: string): Promise<PaymentMethod | null> {
  try {
    const { data, error } = await supabase
      .from('payment_methods')
      .select('*')
      .eq('restaurant_id', restaurantId)
      .eq('id', 'upi-primary')
      .maybeSingle();
    if (error) throw error;
    if (!data) return null;
    return {
      id: String(data.id),
      type: 'upi',
      upiId: data.upi_id ? String(data.upi_id) : '',
      merchantName: data.merchant_name ? String(data.merchant_name) : '',
      qrImageUrl: data.qr_image_url ? String(data.qr_image_url) : '',
      instructions: data.instructions ? String(data.instructions) : '',
      isActive: Boolean(data.is_active),
      updatedAt: toDate(data.updated_at),
    };
  } catch (error) {
    handleSupabaseError(error, OperationType.GET, `paymentMethods/upi-primary`);
  }
}

export async function savePaymentMethod(
  restaurantId: string,
  input: Omit<PaymentMethod, 'id' | 'updatedAt'>
): Promise<void> {
  try {
    const { error } = await supabase.from('payment_methods').upsert({
      id: 'upi-primary',
      restaurant_id: restaurantId,
      type: 'upi',
      upi_id: input.upiId || '',
      merchant_name: input.merchantName || '',
      qr_image_url: input.qrImageUrl || '',
      instructions: input.instructions || '',
      is_active: Boolean(input.isActive),
    });
    if (error) throw error;
  } catch (error) {
    handleSupabaseError(error, OperationType.WRITE, `paymentMethods/upi-primary`);
  }
}

export async function getNfcCards(restaurantId: string): Promise<NfcCard[]> {
  try {
    const { data, error } = await supabase
      .from('nfc_cards')
      .select('*')
      .eq('restaurant_id', restaurantId)
      .order('created_at', { ascending: false })
      .limit(150);
    if (error) throw error;
    return (data ?? []).map((row) => ({
      id: String(row.id),
      code: String(row.code ?? ''),
      label: String(row.label ?? ''),
      locationTag: row.location_tag ? String(row.location_tag) : '',
      sourceType: (row.source_type as 'nfc' | 'qr') ?? 'nfc',
      isActive: Boolean(row.is_active),
      createdAt: toDate(row.created_at),
      updatedAt: toDate(row.updated_at),
    }));
  } catch (error) {
    handleSupabaseError(error, OperationType.LIST, `nfcCards`);
  }
}

export async function createNfcCard(
  restaurantId: string,
  input: Omit<NfcCard, 'id' | 'createdAt' | 'updatedAt'>
): Promise<NfcCard> {
  try {
    const { data, error } = await supabase
      .from('nfc_cards')
      .insert({
        restaurant_id: restaurantId,
        code: input.code,
        label: input.label,
        location_tag: input.locationTag || '',
        source_type: input.sourceType,
        is_active: Boolean(input.isActive),
      })
      .select('*')
      .single();
    if (error || !data) throw error;
    return {
      ...input,
      id: String(data.id),
      createdAt: toDate(data.created_at),
      updatedAt: toDate(data.updated_at),
    };
  } catch (error) {
    handleSupabaseError(error, OperationType.CREATE, `nfcCards`);
  }
}

export async function updateNfcCard(
  restaurantId: string,
  cardId: string,
  patch: Partial<Omit<NfcCard, 'id' | 'createdAt' | 'updatedAt'>>
): Promise<void> {
  try {
    const dbPatch: Record<string, unknown> = {};
    if (patch.code !== undefined) dbPatch.code = patch.code;
    if (patch.label !== undefined) dbPatch.label = patch.label;
    if (patch.locationTag !== undefined) dbPatch.location_tag = patch.locationTag;
    if (patch.sourceType !== undefined) dbPatch.source_type = patch.sourceType;
    if (patch.isActive !== undefined) dbPatch.is_active = patch.isActive;

    const { error } = await supabase
      .from('nfc_cards')
      .update(dbPatch)
      .eq('id', cardId)
      .eq('restaurant_id', restaurantId);
    if (error) throw error;
  } catch (error) {
    handleSupabaseError(error, OperationType.UPDATE, `nfcCards/${cardId}`);
  }
}

export async function deleteNfcCard(restaurantId: string, cardId: string): Promise<void> {
  try {
    const { error } = await supabase
      .from('nfc_cards')
      .delete()
      .eq('id', cardId)
      .eq('restaurant_id', restaurantId);
    if (error) throw error;
  } catch (error) {
    handleSupabaseError(error, OperationType.DELETE, `nfcCards/${cardId}`);
  }
}

export async function getDiningTables(restaurantId: string): Promise<DiningTable[]> {
  try {
    const { data, error } = await supabase
      .from('dining_tables')
      .select('*')
      .eq('restaurant_id', restaurantId)
      .limit(200);
    if (error) throw error;
    return (data ?? [])
      .map(mapDiningTableRow)
      .sort((a, b) => a.tableNumber.localeCompare(b.tableNumber, undefined, { numeric: true }));
  } catch (error) {
    handleSupabaseError(error, OperationType.LIST, `dining_tables`);
  }
}

export async function createDiningTable(
  restaurantId: string,
  input: Omit<DiningTable, 'id' | 'createdAt' | 'updatedAt'>
): Promise<DiningTable> {
  try {
    const { data, error } = await supabase
      .from('dining_tables')
      .insert({
        restaurant_id: restaurantId,
        table_number: input.tableNumber.slice(0, 20),
        label: input.label.slice(0, 80),
        code: input.code.slice(0, 40),
        zone: (input.zone || '').slice(0, 80),
        seats: Math.max(1, Math.min(50, Number(input.seats) || 4)),
        status: input.status,
        is_active: Boolean(input.isActive),
        notes: (input.notes || '').slice(0, 200),
      })
      .select('*')
      .single();
    if (error || !data) throw error;
    return mapDiningTableRow(data);
  } catch (error) {
    handleSupabaseError(error, OperationType.CREATE, `dining_tables`);
  }
}

export async function createBulkDiningTables(
  restaurantId: string,
  items: Omit<DiningTable, 'id' | 'createdAt' | 'updatedAt'>[]
): Promise<DiningTable[]> {
  try {
    const { data, error } = await supabase
      .from('dining_tables')
      .insert(
        items.map((input) => ({
          restaurant_id: restaurantId,
          table_number: input.tableNumber.slice(0, 20),
          label: input.label.slice(0, 80),
          code: input.code.slice(0, 40),
          zone: (input.zone || '').slice(0, 80),
          seats: Math.max(1, Math.min(50, Number(input.seats) || 4)),
          status: input.status,
          is_active: Boolean(input.isActive),
          notes: (input.notes || '').slice(0, 200),
        }))
      )
      .select('*');
    if (error) throw error;
    return (data ?? []).map(mapDiningTableRow);
  } catch (error) {
    handleSupabaseError(error, OperationType.CREATE, `dining_tables`);
  }
}

export async function updateDiningTable(
  restaurantId: string,
  tableId: string,
  patch: Partial<Omit<DiningTable, 'id' | 'createdAt' | 'updatedAt'>>
): Promise<void> {
  try {
    const dbPatch: Record<string, unknown> = {};
    if (patch.tableNumber !== undefined) dbPatch.table_number = patch.tableNumber;
    if (patch.label !== undefined) dbPatch.label = patch.label;
    if (patch.code !== undefined) dbPatch.code = patch.code;
    if (patch.zone !== undefined) dbPatch.zone = patch.zone;
    if (patch.seats !== undefined) dbPatch.seats = patch.seats;
    if (patch.status !== undefined) dbPatch.status = patch.status;
    if (patch.isActive !== undefined) dbPatch.is_active = patch.isActive;
    if (patch.notes !== undefined) dbPatch.notes = patch.notes;

    const { error } = await supabase
      .from('dining_tables')
      .update(dbPatch)
      .eq('id', tableId)
      .eq('restaurant_id', restaurantId);
    if (error) throw error;
  } catch (error) {
    handleSupabaseError(error, OperationType.UPDATE, `dining_tables/${tableId}`);
  }
}

export async function deleteDiningTable(restaurantId: string, tableId: string): Promise<void> {
  try {
    const { error } = await supabase
      .from('dining_tables')
      .delete()
      .eq('id', tableId)
      .eq('restaurant_id', restaurantId);
    if (error) throw error;
  } catch (error) {
    handleSupabaseError(error, OperationType.DELETE, `dining_tables/${tableId}`);
  }
}

export async function recordPageView(
  restaurantId: string,
  source: TrafficSource,
  cardCode?: string
): Promise<void> {
  if (restaurantId.startsWith('demo-') || !isAnalyticsConsentAllowed()) return;
  try {
    await supabase.from('page_views').insert({
      restaurant_id: restaurantId,
      source,
      card_code: cardCode ? cardCode.slice(0, 40) : '',
      date_key: getTodayDateKey(),
      visitor_id: getAnonymousVisitorId(),
      device_type: detectDeviceType(),
    });
  } catch (err) {
    console.warn('Page view tracking skipped:', err);
  }
}

export async function recordLinkClick(
  restaurantId: string,
  params: {
    linkId: string;
    linkType: string;
    linkTitle: string;
    source: TrafficSource;
    cardCode?: string;
  }
): Promise<void> {
  if (restaurantId.startsWith('demo-') || !isAnalyticsConsentAllowed()) return;
  try {
    await supabase.from('link_clicks').insert({
      restaurant_id: restaurantId,
      link_id: params.linkId.slice(0, 128),
      link_type: params.linkType.slice(0, 40),
      link_title: params.linkTitle.slice(0, 80),
      source: params.source,
      card_code: params.cardCode ? params.cardCode.slice(0, 40) : '',
      date_key: getTodayDateKey(),
    });
  } catch (err) {
    console.warn('Link click tracking skipped:', err);
  }
}

export async function getRestaurantAnalytics(restaurantId: string): Promise<{
  pageViews: PageViewEvent[];
  linkClicks: LinkClickEvent[];
}> {
  try {
    const [viewsRes, clicksRes] = await Promise.all([
      supabase
        .from('page_views')
        .select('*')
        .eq('restaurant_id', restaurantId)
        .order('created_at', { ascending: false })
        .limit(500),
      supabase
        .from('link_clicks')
        .select('*')
        .eq('restaurant_id', restaurantId)
        .order('created_at', { ascending: false })
        .limit(500),
    ]);

    if (viewsRes.error) throw viewsRes.error;
    if (clicksRes.error) throw clicksRes.error;

    const pageViews: PageViewEvent[] = (viewsRes.data ?? []).map((row) => ({
      id: String(row.id),
      source: (row.source as TrafficSource) ?? 'direct',
      cardCode: row.card_code ? String(row.card_code) : '',
      dateKey: String(row.date_key ?? getTodayDateKey()),
      visitorId: String(row.visitor_id ?? row.id),
      deviceType: (row.device_type as 'mobile' | 'tablet' | 'desktop') ?? 'mobile',
      createdAt: toDate(row.created_at),
    }));

    const linkClicks: LinkClickEvent[] = (clicksRes.data ?? []).map((row) => ({
      id: String(row.id),
      linkId: String(row.link_id ?? ''),
      linkType: String(row.link_type ?? 'custom'),
      linkTitle: String(row.link_title ?? 'Link'),
      source: (row.source as TrafficSource) ?? 'direct',
      cardCode: row.card_code ? String(row.card_code) : '',
      dateKey: String(row.date_key ?? getTodayDateKey()),
      createdAt: toDate(row.created_at),
    }));

    return { pageViews, linkClicks };
  } catch (error) {
    handleSupabaseError(error, OperationType.LIST, `page_views`);
  }
}

export async function getRestaurantMembers(restaurantId: string): Promise<RestaurantMember[]> {
  try {
    const { data, error } = await supabase
      .from('restaurant_members')
      .select('*')
      .eq('restaurant_id', restaurantId)
      .limit(50);
    if (error) throw error;
    return (data ?? []).map((row) => ({
      id: String(row.id),
      uid: String(row.uid ?? row.id),
      email: String(row.email ?? ''),
      name: String(row.name ?? ''),
      role: (row.role as 'owner' | 'manager' | 'staff') ?? 'staff',
      assignmentId: row.assignment_id ? String(row.assignment_id) : undefined,
      createdAt: toDate(row.created_at),
    }));
  } catch (error) {
    handleSupabaseError(error, OperationType.LIST, `restaurant_members`);
  }
}

export async function getRestaurantStaffAssignments(
  restaurantId: string,
  ownerId: string
): Promise<StaffAssignment[]> {
  try {
    const { data, error } = await supabase
      .from('staff_assignments')
      .select('*')
      .eq('restaurant_id', restaurantId)
      .eq('owner_id', ownerId)
      .order('created_at', { ascending: false })
      .limit(100);
    if (error) throw error;
    return (data ?? []).map(mapStaffAssignmentRow);
  } catch (error) {
    handleSupabaseError(error, OperationType.LIST, 'staff_assignments');
  }
}

export async function addWaiterAssignment(params: {
  restaurant: Restaurant;
  ownerId: string;
  staffName: string;
  staffEmail: string;
}): Promise<StaffAssignment> {
  const normalizedEmail = params.staffEmail.trim().toLowerCase().slice(0, 254);
  const cleanName = params.staffName.trim().slice(0, 120);

  if (!normalizedEmail || !normalizedEmail.includes('@')) {
    throw new Error('Please enter a valid email address for the waiter.');
  }
  if (!cleanName) {
    throw new Error('Waiter display name is required.');
  }

  try {
    const existing = await getRestaurantStaffAssignments(params.restaurant.id, params.ownerId);
    if (existing.some((a) => a.staffEmail.toLowerCase() === normalizedEmail)) {
      throw new Error(`${normalizedEmail} is already assigned as floor staff for this venue.`);
    }

    const { data, error } = await supabase
      .from('staff_assignments')
      .insert({
        restaurant_id: params.restaurant.id,
        restaurant_name: params.restaurant.name.slice(0, 120),
        restaurant_slug: params.restaurant.slug,
        owner_id: params.ownerId,
        staff_email: normalizedEmail,
        staff_name: cleanName,
        role: 'staff',
        is_active: true,
      })
      .select('*')
      .single();
    if (error || !data) throw error;
    return mapStaffAssignmentRow(data);
  } catch (error) {
    if (error instanceof Error && (error.message.includes('already assigned') || error.message.includes('valid email'))) {
      throw error;
    }
    handleSupabaseError(error, OperationType.CREATE, 'staff_assignments');
  }
}

export async function removeWaiterAssignment(
  assignment: StaffAssignment,
  matchedMemberId?: string
): Promise<void> {
  try {
    const { error } = await supabase.from('staff_assignments').delete().eq('id', assignment.id);
    if (error) throw error;
    const uidToRemove = matchedMemberId || assignment.staffUid;
    if (uidToRemove && uidToRemove !== assignment.ownerId) {
      await supabase
        .from('restaurant_members')
        .delete()
        .eq('restaurant_id', assignment.restaurantId)
        .eq('uid', uidToRemove);
    }
  } catch (error) {
    handleSupabaseError(error, OperationType.DELETE, `staff_assignments/${assignment.id}`);
  }
}

export async function getWaiterAssignedRestaurants(params: {
  uid: string;
  email: string;
  displayName: string;
}): Promise<{ restaurants: Restaurant[]; assignments: StaffAssignment[] }> {
  try {
    const { data: claimedRows, error: rpcErr } = await supabase.rpc('claim_waiter_assignments');
    let assignments: StaffAssignment[] = [];

    if (!rpcErr && Array.isArray(claimedRows)) {
      assignments = claimedRows.map(mapStaffAssignmentRow);
    } else {
      const { data, error } = await supabase
        .from('staff_assignments')
        .select('*')
        .ilike('staff_email', params.email.trim())
        .eq('is_active', true)
        .limit(25);
      if (error) throw error;
      assignments = (data ?? []).map(mapStaffAssignmentRow);
    }

    const restaurantIds = Array.from(new Set(assignments.map((a) => a.restaurantId).filter(Boolean)));
    if (restaurantIds.length === 0) {
      return { restaurants: [], assignments };
    }

    const { data: restRows, error: restErr } = await supabase
      .from('restaurants')
      .select('*')
      .in('id', restaurantIds);
    if (restErr) throw restErr;

    return {
      restaurants: (restRows ?? []).map(mapRestaurantRow),
      assignments,
    };
  } catch (error) {
    handleSupabaseError(error, OperationType.LIST, 'staff_assignments');
  }
}

export function subscribeDiningTables(
  restaurantId: string,
  onData: (tables: DiningTable[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const fetchTables = async () => {
    try {
      const items = await getDiningTables(restaurantId);
      onData(items);
    } catch (err) {
      if (onError) onError(err);
      else console.error('Tables listener error:', err);
    }
  };

  void fetchTables();

  const channel = supabase
    .channel(`dining_tables_${restaurantId}`)
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'dining_tables',
        filter: `restaurant_id=eq.${restaurantId}`,
      },
      () => {
        void fetchTables();
      }
    )
    .subscribe();

  return () => {
    void supabase.removeChannel(channel);
  };
}

export async function getSubscription(restaurantId: string): Promise<Subscription | null> {
  try {
    const { data, error } = await supabase
      .from('subscriptions')
      .select('*')
      .eq('restaurant_id', restaurantId)
      .maybeSingle();
    if (error) throw error;
    if (!data) return null;
    return mapSubscriptionRow(data);
  } catch (error) {
    handleSupabaseError(error, OperationType.GET, `subscriptions/${restaurantId}`);
  }
}

export async function getAdminPlatformSnapshot(): Promise<{
  restaurants: Restaurant[];
  users: UserProfile[];
  subscriptions: Subscription[];
  activities: PlatformActivity[];
  statsByRestaurant: Record<string, AdminVenueStats>;
  scanEvents: AdminScanEvent[];
  clickEvents: AdminClickEvent[];
  revenueEvents: AdminRevenueEvent[];
}> {
  try {
    const [restRes, usersRes, subsRes, actRes] = await Promise.all([
      supabase.from('restaurants').select('*').order('created_at', { ascending: false }).limit(100),
      supabase.from('profiles').select('*').limit(100),
      supabase.from('subscriptions').select('*').limit(100),
      supabase
        .from('platform_activity')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(40),
    ]);

    if (restRes.error) throw restRes.error;
    if (usersRes.error) throw usersRes.error;
    if (subsRes.error) throw subsRes.error;
    if (actRes.error) throw actRes.error;

    const restaurants = (restRes.data ?? []).map(mapRestaurantRow);
    const users: UserProfile[] = (usersRes.data ?? []).map((d) => ({
      uid: String(d.uid),
      email: String(d.email ?? ''),
      displayName: String(d.display_name ?? ''),
      photoURL: d.photo_url ? String(d.photo_url) : '',
      role: (d.role as 'owner' | 'admin') ?? 'owner',
      dateOfBirth: d.date_of_birth ? String(d.date_of_birth) : undefined,
      ageVerified: typeof d.age_verified === 'boolean' ? d.age_verified : undefined,
      createdAt: toDate(d.created_at),
      updatedAt: toDate(d.updated_at),
    }));
    const subscriptions = (subsRes.data ?? []).map(mapSubscriptionRow);
    const activities: PlatformActivity[] = (actRes.data ?? []).map((d) => ({
      id: String(d.id),
      actorUid: String(d.actor_uid ?? ''),
      actorEmail: String(d.actor_email ?? ''),
      action: String(d.action ?? ''),
      targetName: String(d.target_name ?? ''),
      restaurantId: d.restaurant_id ? String(d.restaurant_id) : undefined,
      createdAt: toDate(d.created_at),
    }));

    const statsByRestaurant: Record<string, AdminVenueStats> = {};
    const scanEvents: AdminScanEvent[] = [];
    const clickEvents: AdminClickEvent[] = [];
    const revenueEvents: AdminRevenueEvent[] = [];

    await Promise.all(
      restaurants.slice(0, 25).map(async (r) => {
        const [v, c, n, orders, payments] = await Promise.all([
          supabase
            .from('page_views')
            .select('source, date_key, created_at')
            .eq('restaurant_id', r.id)
            .order('created_at', { ascending: false })
            .limit(300),
          supabase
            .from('link_clicks')
            .select('source, date_key, created_at')
            .eq('restaurant_id', r.id)
            .order('created_at', { ascending: false })
            .limit(300),
          supabase.from('nfc_cards').select('id').eq('restaurant_id', r.id).limit(100),
          supabase
            .from('table_orders')
            .select('status, total_amount, created_at')
            .eq('restaurant_id', r.id)
            .order('created_at', { ascending: false })
            .limit(200),
          supabase
            .from('direct_payments')
            .select('status, order_id, amount, created_at')
            .eq('restaurant_id', r.id)
            .order('created_at', { ascending: false })
            .limit(200),
        ]);

        let nfcScans = 0;
        let qrScans = 0;
        let directViews = 0;

        (v.data ?? []).forEach((row) => {
          const source = (row.source as TrafficSource) ?? 'direct';
          if (source === 'nfc') nfcScans += 1;
          else if (source === 'qr') qrScans += 1;
          else directViews += 1;
          scanEvents.push({
            dateKey: String(row.date_key ?? toDateKey(toDate(row.created_at))),
            source,
            restaurantId: r.id,
          });
        });

        (c.data ?? []).forEach((row) => {
          clickEvents.push({
            dateKey: String(row.date_key ?? toDateKey(toDate(row.created_at))),
            source: (row.source as TrafficSource) ?? 'direct',
            restaurantId: r.id,
          });
        });

        let orderRevenue = 0;
        let orderCount = 0;
        (orders.data ?? []).forEach((row) => {
          if (row.status === 'canceled') return;
          const amount = Number(row.total_amount ?? 0);
          if (!Number.isFinite(amount) || amount <= 0) return;
          orderRevenue += amount;
          orderCount += 1;
          revenueEvents.push({
            dateKey: toDateKey(toDate(row.created_at)),
            amount,
            kind: 'order',
            restaurantId: r.id,
          });
        });

        let directPayRevenue = 0;
        (payments.data ?? []).forEach((row) => {
          if (row.status === 'rejected' || row.order_id) return;
          const amount = Number(row.amount ?? 0);
          if (!Number.isFinite(amount) || amount <= 0) return;
          directPayRevenue += amount;
          revenueEvents.push({
            dateKey: toDateKey(toDate(row.created_at)),
            amount,
            kind: 'direct_payment',
            restaurantId: r.id,
          });
        });

        statsByRestaurant[r.id] = {
          views: v.data?.length ?? 0,
          clicks: c.data?.length ?? 0,
          cards: n.data?.length ?? 0,
          nfcScans,
          qrScans,
          directViews,
          orderRevenue,
          directPayRevenue,
          diningRevenue: orderRevenue + directPayRevenue,
          orderCount,
        };
      })
    );

    return {
      restaurants,
      users,
      subscriptions,
      activities,
      statsByRestaurant,
      scanEvents,
      clickEvents,
      revenueEvents,
    };
  } catch (error) {
    handleSupabaseError(error, OperationType.LIST, 'restaurants');
  }
}

export async function requestSubscriptionPlan(
  restaurantId: string,
  requestedPlan: SubscriptionPlan,
  requestNote?: string
): Promise<void> {
  try {
    const cleanNote = requestNote?.trim().slice(0, 300) || null;
    const { error } = await supabase
      .from('subscriptions')
      .update({
        requested_plan: requestedPlan,
        request_note: cleanNote,
        requested_at: new Date().toISOString(),
      })
      .eq('restaurant_id', restaurantId);
    if (error) throw error;
  } catch (error) {
    handleSupabaseError(error, OperationType.UPDATE, `subscriptions/${restaurantId}`);
  }
}

export async function adminUpdateSubscription(
  restaurantId: string,
  plan: SubscriptionPlan,
  status: SubscriptionStatus,
  dueDate?: string,
  clearRequest?: boolean
): Promise<void> {
  try {
    const spec = PLAN_CATALOG[plan];
    const patch: Record<string, unknown> = {
      plan,
      status,
      nfc_card_limit: spec.nfcCardLimit,
      monthly_price: spec.price,
    };
    if (dueDate !== undefined) patch.due_date = dueDate.slice(0, 10);
    if (clearRequest) {
      patch.requested_plan = null;
      patch.request_note = null;
      patch.requested_at = null;
    }
    const { error } = await supabase
      .from('subscriptions')
      .update(patch)
      .eq('restaurant_id', restaurantId);
    if (error) throw error;
  } catch (error) {
    handleSupabaseError(error, OperationType.UPDATE, `subscriptions/${restaurantId}`);
  }
}

export async function adminApproveSubscriptionRequest(params: {
  restaurantId: string;
  slug: string;
  approvedPlan: SubscriptionPlan;
}): Promise<void> {
  try {
    const spec = PLAN_CATALOG[params.approvedPlan];
    const { error: subErr } = await supabase
      .from('subscriptions')
      .update({
        plan: params.approvedPlan,
        status: 'active',
        nfc_card_limit: spec.nfcCardLimit,
        monthly_price: spec.price,
        requested_plan: null,
        request_note: null,
        requested_at: null,
      })
      .eq('restaurant_id', params.restaurantId);
    if (subErr) throw subErr;

    await supabase
      .from('restaurants')
      .update({ is_active: true })
      .eq('id', params.restaurantId);

    if (params.slug) {
      await supabase.from('slugs').update({ is_active: true }).eq('slug', params.slug);
    }
  } catch (error) {
    handleSupabaseError(error, OperationType.UPDATE, `subscriptions/${params.restaurantId}`);
  }
}

export async function adminRejectPlanRequest(restaurantId: string): Promise<void> {
  try {
    const { error } = await supabase
      .from('subscriptions')
      .update({
        requested_plan: null,
        request_note: null,
        requested_at: null,
      })
      .eq('restaurant_id', restaurantId);
    if (error) throw error;
  } catch (error) {
    handleSupabaseError(error, OperationType.UPDATE, `subscriptions/${restaurantId}`);
  }
}

export async function getAdminPaymentReminders(): Promise<PaymentReminder[]> {
  try {
    const { data, error } = await supabase
      .from('payment_reminders')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(100);
    if (error) throw error;
    return (data ?? []).map(mapReminderRow);
  } catch (error) {
    handleSupabaseError(error, OperationType.LIST, 'payment_reminders');
  }
}

export async function getOwnerPaymentReminders(ownerId: string): Promise<PaymentReminder[]> {
  try {
    const { data, error } = await supabase
      .from('payment_reminders')
      .select('*')
      .eq('owner_id', ownerId)
      .order('created_at', { ascending: false })
      .limit(50);
    if (error) throw error;
    return (data ?? []).map(mapReminderRow);
  } catch (error) {
    handleSupabaseError(error, OperationType.LIST, 'payment_reminders');
  }
}

export async function createPaymentReminder(
  input: Omit<PaymentReminder, 'id' | 'createdAt' | 'acknowledgedAt'>
): Promise<PaymentReminder> {
  try {
    const { data, error } = await supabase
      .from('payment_reminders')
      .insert({
        restaurant_id: input.restaurantId,
        restaurant_name: input.restaurantName.slice(0, 120),
        owner_id: input.ownerId,
        owner_email: input.ownerEmail.slice(0, 254),
        owner_phone: (input.ownerPhone || '').slice(0, 40),
        admin_email: input.adminEmail.slice(0, 254),
        amount_due: Number(input.amountDue),
        due_date: (input.dueDate || '').slice(0, 10),
        channel: input.channel,
        audience: input.audience,
        message: input.message.slice(0, 600),
        status: input.status,
        sent_by_uid: input.sentByUid,
        sent_by_email: input.sentByEmail.slice(0, 254),
      })
      .select('*')
      .single();
    if (error || !data) throw error;
    return mapReminderRow(data);
  } catch (error) {
    handleSupabaseError(error, OperationType.CREATE, 'payment_reminders');
  }
}

export async function acknowledgePaymentReminder(reminderId: string): Promise<void> {
  try {
    const { error } = await supabase
      .from('payment_reminders')
      .update({
        status: 'acknowledged',
        acknowledged_at: new Date().toISOString(),
      })
      .eq('id', reminderId);
    if (error) throw error;
  } catch (error) {
    handleSupabaseError(error, OperationType.UPDATE, `payment_reminders/${reminderId}`);
  }
}

export async function resolvePaymentReminder(reminderId: string): Promise<void> {
  try {
    const { error } = await supabase
      .from('payment_reminders')
      .update({ status: 'resolved' })
      .eq('id', reminderId);
    if (error) throw error;
  } catch (error) {
    handleSupabaseError(error, OperationType.UPDATE, `payment_reminders/${reminderId}`);
  }
}

export async function getAdminAlertSettings(): Promise<AdminAlertSettings> {
  try {
    const { data, error } = await supabase
      .from('platform_settings')
      .select('*')
      .eq('id', 'paymentAlerts')
      .maybeSingle();
    if (error || !data) {
      return {
        adminEmail: ADMIN_EMAIL,
        adminWhatsApp: '',
        autoRemindOnPastDue: true,
      };
    }
    return {
      adminEmail: data.admin_email ? String(data.admin_email) : ADMIN_EMAIL,
      adminWhatsApp: data.admin_whatsapp ? String(data.admin_whatsapp) : '',
      autoRemindOnPastDue:
        data.auto_remind_on_past_due === undefined ? true : Boolean(data.auto_remind_on_past_due),
    };
  } catch {
    return {
      adminEmail: ADMIN_EMAIL,
      adminWhatsApp: '',
      autoRemindOnPastDue: true,
    };
  }
}

export async function saveAdminAlertSettings(input: AdminAlertSettings): Promise<void> {
  try {
    const { error } = await supabase.from('platform_settings').upsert({
      id: 'paymentAlerts',
      admin_email: input.adminEmail.trim().slice(0, 254),
      admin_whatsapp: input.adminWhatsApp.trim().slice(0, 40),
      auto_remind_on_past_due: Boolean(input.autoRemindOnPastDue),
    });
    if (error) throw error;
  } catch (error) {
    handleSupabaseError(error, OperationType.WRITE, 'platform_settings/paymentAlerts');
  }
}

export async function createWaiterCall(
  restaurantId: string,
  input: { tableNumber: string; reason: string; note?: string }
): Promise<WaiterCall> {
  const tableNumber = input.tableNumber.trim().slice(0, 20) || '1';
  const reason = input.reason.trim().slice(0, 80) || 'Need Assistance';
  const note = (input.note || '').trim().slice(0, 200);
  const visitorId = getAnonymousVisitorId().slice(0, 64);
  const now = new Date();

  if (restaurantId.startsWith('demo-')) {
    return {
      id: `demo-call-${Date.now()}`,
      tableNumber,
      reason,
      note: note || undefined,
      status: 'pending',
      visitorId,
      createdAt: now,
      updatedAt: now,
    };
  }

  try {
    const { data, error } = await supabase
      .from('waiter_calls')
      .insert({
        restaurant_id: restaurantId,
        table_number: tableNumber,
        reason,
        note,
        status: 'pending',
        visitor_id: visitorId,
      })
      .select('*')
      .single();
    if (error || !data) throw error;
    return mapWaiterCallRow(data);
  } catch (error) {
    handleSupabaseError(error, OperationType.CREATE, 'waiter_calls');
  }
}

export function subscribeWaiterCalls(
  restaurantId: string,
  onData: (calls: WaiterCall[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const fetchCalls = async () => {
    const { data, error } = await supabase
      .from('waiter_calls')
      .select('*')
      .eq('restaurant_id', restaurantId)
      .order('created_at', { ascending: false })
      .limit(60);
    if (error) {
      if (onError) onError(error);
      else console.error('Waiter calls listener error:', error);
      return;
    }
    onData((data ?? []).map(mapWaiterCallRow));
  };

  void fetchCalls();

  const channel = supabase
    .channel(`waiter_calls_${restaurantId}`)
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'waiter_calls',
        filter: `restaurant_id=eq.${restaurantId}`,
      },
      () => {
        void fetchCalls();
      }
    )
    .subscribe();

  return () => {
    void supabase.removeChannel(channel);
  };
}

export async function updateWaiterCallStatus(
  restaurantId: string,
  callId: string,
  status: WaiterCallStatus
): Promise<void> {
  try {
    const { error } = await supabase
      .from('waiter_calls')
      .update({ status })
      .eq('id', callId)
      .eq('restaurant_id', restaurantId);
    if (error) throw error;
  } catch (error) {
    handleSupabaseError(error, OperationType.UPDATE, `waiter_calls/${callId}`);
  }
}

export async function deleteWaiterCall(restaurantId: string, callId: string): Promise<void> {
  try {
    const { error } = await supabase
      .from('waiter_calls')
      .delete()
      .eq('id', callId)
      .eq('restaurant_id', restaurantId);
    if (error) throw error;
  } catch (error) {
    handleSupabaseError(error, OperationType.DELETE, `waiter_calls/${callId}`);
  }
}

export async function createTableOrder(
  restaurantId: string,
  input: {
    tableNumber: string;
    guestName?: string;
    items: OrderItem[];
    totalAmount: number;
    notes?: string;
    paymentStatus: 'unpaid' | 'payment_sent';
    paymentMethod: TableOrderPaymentMethod;
    paymentRef?: string;
  }
): Promise<TableOrder> {
  const tableNumber = input.tableNumber.trim().slice(0, 20) || '1';
  const guestName = (input.guestName || '').trim().slice(0, 80);
  const notes = (input.notes || '').trim().slice(0, 300);
  const paymentRef = (input.paymentRef || '').trim().slice(0, 100);
  const visitorId = getAnonymousVisitorId().slice(0, 64);
  const cleanItems: OrderItem[] = input.items.slice(0, 50).map((item) => ({
    itemId: String(item.itemId).slice(0, 128),
    name: String(item.name).slice(0, 120),
    price: Math.max(0, Math.min(1000000, Number(item.price) || 0)),
    quantity: Math.max(1, Math.min(99, Math.round(Number(item.quantity) || 1))),
  }));
  const totalAmount = Math.max(
    0,
    Math.min(1000000, Math.round((Number(input.totalAmount) || 0) * 100) / 100)
  );
  const now = new Date();

  if (restaurantId.startsWith('demo-')) {
    return {
      id: `demo-order-${Date.now()}`,
      tableNumber,
      guestName: guestName || undefined,
      items: cleanItems,
      totalAmount,
      notes: notes || undefined,
      status: 'pending',
      paymentStatus: input.paymentStatus,
      paymentMethod: input.paymentMethod,
      paymentRef: paymentRef || undefined,
      visitorId,
      createdAt: now,
      updatedAt: now,
    };
  }

  try {
    const { data, error } = await supabase
      .from('table_orders')
      .insert({
        restaurant_id: restaurantId,
        table_number: tableNumber,
        guest_name: guestName,
        items: cleanItems,
        total_amount: totalAmount,
        notes,
        status: 'pending',
        payment_status: input.paymentStatus,
        payment_method: input.paymentMethod,
        payment_ref: paymentRef,
        visitor_id: visitorId,
      })
      .select('*')
      .single();
    if (error || !data) throw error;
    return mapTableOrderRow(data);
  } catch (error) {
    handleSupabaseError(error, OperationType.CREATE, 'table_orders');
  }
}

export function subscribeTableOrders(
  restaurantId: string,
  onData: (orders: TableOrder[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const fetchOrders = async () => {
    const { data, error } = await supabase
      .from('table_orders')
      .select('*')
      .eq('restaurant_id', restaurantId)
      .order('created_at', { ascending: false })
      .limit(80);
    if (error) {
      if (onError) onError(error);
      else console.error('Table orders listener error:', error);
      return;
    }
    onData((data ?? []).map(mapTableOrderRow));
  };

  void fetchOrders();

  const channel = supabase
    .channel(`table_orders_${restaurantId}`)
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'table_orders',
        filter: `restaurant_id=eq.${restaurantId}`,
      },
      () => {
        void fetchOrders();
      }
    )
    .subscribe();

  return () => {
    void supabase.removeChannel(channel);
  };
}

export async function updateTableOrder(
  restaurantId: string,
  orderId: string,
  patch: {
    status?: TableOrderStatus;
    paymentStatus?: TableOrderPaymentStatus;
    paymentMethod?: TableOrderPaymentMethod;
    paymentRef?: string;
  }
): Promise<void> {
  try {
    const dbPatch: Record<string, unknown> = {};
    if (patch.status !== undefined) dbPatch.status = patch.status;
    if (patch.paymentStatus !== undefined) dbPatch.payment_status = patch.paymentStatus;
    if (patch.paymentMethod !== undefined) dbPatch.payment_method = patch.paymentMethod;
    if (patch.paymentRef !== undefined) dbPatch.payment_ref = patch.paymentRef;

    const { error } = await supabase
      .from('table_orders')
      .update(dbPatch)
      .eq('id', orderId)
      .eq('restaurant_id', restaurantId);
    if (error) throw error;
  } catch (error) {
    handleSupabaseError(error, OperationType.UPDATE, `table_orders/${orderId}`);
  }
}

export async function deleteTableOrder(restaurantId: string, orderId: string): Promise<void> {
  try {
    const { error } = await supabase
      .from('table_orders')
      .delete()
      .eq('id', orderId)
      .eq('restaurant_id', restaurantId);
    if (error) throw error;
  } catch (error) {
    handleSupabaseError(error, OperationType.DELETE, `table_orders/${orderId}`);
  }
}

export async function createDirectPayment(
  restaurantId: string,
  input: {
    tableNumber: string;
    orderId?: string;
    amount: number;
    method: DirectPaymentMethod;
    referenceId?: string;
    note?: string;
  }
): Promise<DirectPayment> {
  const tableNumber = input.tableNumber.trim().slice(0, 20) || '1';
  const orderId = (input.orderId || '').trim().slice(0, 128);
  const amount = Math.max(
    1,
    Math.min(1000000, Math.round((Number(input.amount) || 0) * 100) / 100)
  );
  const referenceId = (input.referenceId || '').trim().slice(0, 100);
  const note = (input.note || '').trim().slice(0, 200);
  const visitorId = getAnonymousVisitorId().slice(0, 64);
  const now = new Date();

  if (restaurantId.startsWith('demo-')) {
    return {
      id: `demo-pay-${Date.now()}`,
      tableNumber,
      orderId: orderId || undefined,
      amount,
      method: input.method,
      referenceId: referenceId || undefined,
      note: note || undefined,
      status: 'submitted',
      visitorId,
      createdAt: now,
      updatedAt: now,
    };
  }

  try {
    const { data, error } = await supabase
      .from('direct_payments')
      .insert({
        restaurant_id: restaurantId,
        table_number: tableNumber,
        order_id: orderId || null,
        amount,
        method: input.method,
        reference_id: referenceId,
        note,
        status: 'submitted',
        visitor_id: visitorId,
      })
      .select('*')
      .single();
    if (error || !data) throw error;
    return mapDirectPaymentRow(data);
  } catch (error) {
    handleSupabaseError(error, OperationType.CREATE, 'direct_payments');
  }
}

export function subscribeDirectPayments(
  restaurantId: string,
  onData: (payments: DirectPayment[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const fetchPayments = async () => {
    const { data, error } = await supabase
      .from('direct_payments')
      .select('*')
      .eq('restaurant_id', restaurantId)
      .order('created_at', { ascending: false })
      .limit(80);
    if (error) {
      if (onError) onError(error);
      else console.error('Direct payments listener error:', error);
      return;
    }
    onData((data ?? []).map(mapDirectPaymentRow));
  };

  void fetchPayments();

  const channel = supabase
    .channel(`direct_payments_${restaurantId}`)
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'direct_payments',
        filter: `restaurant_id=eq.${restaurantId}`,
      },
      () => {
        void fetchPayments();
      }
    )
    .subscribe();

  return () => {
    void supabase.removeChannel(channel);
  };
}

export async function updateDirectPaymentStatus(
  restaurantId: string,
  paymentId: string,
  status: DirectPaymentStatus
): Promise<void> {
  try {
    const { error } = await supabase
      .from('direct_payments')
      .update({ status })
      .eq('id', paymentId)
      .eq('restaurant_id', restaurantId);
    if (error) throw error;
  } catch (error) {
    handleSupabaseError(error, OperationType.UPDATE, `direct_payments/${paymentId}`);
  }
}

export async function deleteDirectPayment(
  restaurantId: string,
  paymentId: string
): Promise<void> {
  try {
    const { error } = await supabase
      .from('direct_payments')
      .delete()
      .eq('id', paymentId)
      .eq('restaurant_id', restaurantId);
    if (error) throw error;
  } catch (error) {
    handleSupabaseError(error, OperationType.DELETE, `direct_payments/${paymentId}`);
  }
}

export async function createTableReservation(
  restaurantId: string,
  input: {
    reservationDate: string;
    timeSlot: string;
    partySize: number;
    guestName: string;
    guestPhone: string;
    seatingPreference?: SeatingPreference;
    notes?: string;
  }
): Promise<TableReservation> {
  const reservationDate = input.reservationDate.trim().slice(0, 10);
  const timeSlot = input.timeSlot.trim().slice(0, 20);
  const partySize = Math.max(1, Math.min(20, Math.round(Number(input.partySize) || 2)));
  const guestName = input.guestName.trim().slice(0, 80);
  const guestPhone = input.guestPhone.trim().slice(0, 24);
  const seatingPreference: SeatingPreference = input.seatingPreference || 'any';
  const notes = (input.notes || '').trim().slice(0, 200);
  const visitorId = getAnonymousVisitorId().slice(0, 64);
  const now = new Date();

  if (!/^(19|20)\d{2}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(reservationDate)) {
    throw new Error('Please choose a valid reservation date.');
  }
  if (timeSlot.length < 3) {
    throw new Error('Please select a reservation time slot.');
  }
  if (guestName.length < 1) {
    throw new Error('Please enter your name.');
  }
  if (guestPhone.length < 5) {
    throw new Error('Please enter a valid contact phone number.');
  }

  if (restaurantId.startsWith('demo-')) {
    return {
      id: `demo-res-${Date.now()}`,
      reservationDate,
      timeSlot,
      partySize,
      guestName,
      guestPhone,
      seatingPreference,
      notes: notes || undefined,
      status: 'pending',
      visitorId,
      createdAt: now,
      updatedAt: now,
    };
  }

  try {
    const { data, error } = await supabase
      .from('table_reservations')
      .insert({
        restaurant_id: restaurantId,
        reservation_date: reservationDate,
        time_slot: timeSlot,
        party_size: partySize,
        guest_name: guestName,
        guest_phone: guestPhone,
        seating_preference: seatingPreference,
        notes,
        status: 'pending',
        visitor_id: visitorId,
      })
      .select('*')
      .single();
    if (error || !data) throw error;
    return mapReservationRow(data);
  } catch (error) {
    handleSupabaseError(error, OperationType.CREATE, 'table_reservations');
  }
}

export function subscribeTableReservations(
  restaurantId: string,
  onData: (reservations: TableReservation[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const fetchReservations = async () => {
    const { data, error } = await supabase
      .from('table_reservations')
      .select('*')
      .eq('restaurant_id', restaurantId)
      .order('created_at', { ascending: false })
      .limit(80);
    if (error) {
      if (onError) onError(error);
      else console.error('Table reservations listener error:', error);
      return;
    }
    onData((data ?? []).map(mapReservationRow));
  };

  void fetchReservations();

  const channel = supabase
    .channel(`table_reservations_${restaurantId}`)
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'table_reservations',
        filter: `restaurant_id=eq.${restaurantId}`,
      },
      () => {
        void fetchReservations();
      }
    )
    .subscribe();

  return () => {
    void supabase.removeChannel(channel);
  };
}

export async function updateTableReservation(
  restaurantId: string,
  reservationId: string,
  patch: {
    status?: TableReservationStatus;
    assignedTable?: string;
  }
): Promise<void> {
  try {
    const cleanPatch: Record<string, unknown> = {};
    if (patch.status !== undefined) cleanPatch.status = patch.status;
    if (patch.assignedTable !== undefined) cleanPatch.assigned_table = patch.assignedTable.trim().slice(0, 20);

    const { error } = await supabase
      .from('table_reservations')
      .update(cleanPatch)
      .eq('id', reservationId)
      .eq('restaurant_id', restaurantId);
    if (error) throw error;
  } catch (error) {
    handleSupabaseError(error, OperationType.UPDATE, `table_reservations/${reservationId}`);
  }
}

export async function deleteTableReservation(
  restaurantId: string,
  reservationId: string
): Promise<void> {
  try {
    const { error } = await supabase
      .from('table_reservations')
      .delete()
      .eq('id', reservationId)
      .eq('restaurant_id', restaurantId);
    if (error) throw error;
  } catch (error) {
    handleSupabaseError(error, OperationType.DELETE, `table_reservations/${reservationId}`);
  }
}
