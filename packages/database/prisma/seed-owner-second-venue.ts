/**
 * Idempotent: ensures owner1 has a second APPROVED venue with clearly different
 * CRM data (bookings / leads / staff / inventory / tasks) for multi-venue demos.
 *
 * Run: pnpm --filter @venue-manager/database db:seed-multi-venue
 */
import {
  PrismaClient,
  BusinessType,
  BusinessStatus,
  BookingStatus,
  EventType,
  InvoiceStatus,
  PaymentStatus,
  PaymentMethod,
  PaymentType,
  LeadStatus,
  LeadSource,
  TaskPriority,
  TaskStatus,
  StaffStatus,
  VenueType,
  VenueStatus,
} from '@prisma/client';
import {
  generateBookingNumber,
  generateInvoiceNumber,
  generatePaymentNumber,
  generateLeadNumber,
  calculateGST,
  getVenueImageUrl,
  slugify,
} from '@venue-manager/utils';

const prisma = new PrismaClient();

const SECOND_SLUG = 'emerald-lakeside-lawn-owner1';

async function main() {
  const owner = await prisma.user.findFirst({
    where: { email: 'owner1@evanto.co.in', deletedAt: null },
  });
  if (!owner) throw new Error('owner1@evanto.co.in not found — run full db:seed first');

  const admin = await prisma.user.findFirst({
    where: { email: 'admin@evanto.co.in', deletedAt: null },
  });
  const sales = await prisma.user.findFirst({
    where: { email: 'sales1@evanto.co.in', deletedAt: null },
  });
  if (!admin || !sales) throw new Error('admin/sales demo users missing');

  const city =
    (await prisma.city.findFirst({ where: { name: 'Bangalore' } })) ||
    (await prisma.city.findFirst());

  const existing = await prisma.business.findFirst({
    where: { slug: SECOND_SLUG, deletedAt: null },
  });

  let business =
    existing ||
    (await prisma.business.create({
      data: {
        type: BusinessType.VENUE,
        status: BusinessStatus.APPROVED,
        slug: SECOND_SLUG,
        businessName: 'Emerald Lakeside Lawn',
        ownerName: `${owner.firstName} ${owner.lastName}`,
        ownerEmail: owner.email,
        ownerPhone: owner.phone || '9888800002',
        description:
          'Open-air lakeside lawn for receptions and destination-style celebrations. Distinct from Royal Orchid Banquet for multi-venue CRM demos.',
        shortDescription: 'Lakeside lawn · outdoor receptions',
        address: '12 Lake Bund Road, Whitefield',
        city: city?.name || 'Bangalore',
        state: city?.state || 'Karnataka',
        pincode: '560066',
        capacityMin: 150,
        capacityMax: 800,
        basePrice: 275000,
        venueType: VenueType.LAWN,
        primaryContactName: 'Priya Nair',
        primaryContactPhone: '9876500211',
        gstNumber: '29AABCE1234F1Z5',
        rating: 4.6,
        reviewCount: 18,
        isFeatured: true,
        approvedAt: new Date(),
        approvedById: admin.id,
        ownerId: owner.id,
        onboardedById: sales.id,
        cityId: city?.id,
        images: {
          create: [
            {
              url: getVenueImageUrl(501),
              isPrimary: true,
              sortOrder: 0,
              caption: 'Lakeside lawn at dusk',
            },
          ],
        },
        packages: {
          create: [
            {
              name: 'Sunset Lawn Package',
              description: 'Lawn + basic decor + seating for 300',
              price: 320000,
              minGuests: 150,
              maxGuests: 400,
            },
            {
              name: 'Grand Outdoor Wedding',
              description: 'Full lawn takeover with stage & lighting',
              price: 580000,
              minGuests: 300,
              maxGuests: 800,
            },
          ],
        },
        verifications: {
          create: {
            fromStatus: BusinessStatus.PENDING_VERIFICATION,
            toStatus: BusinessStatus.APPROVED,
            action: 'APPROVE',
            notes: 'Seeded second venue for multi-venue CRM',
            actorId: admin.id,
          },
        },
      },
    }));

  if (existing && existing.ownerId !== owner.id) {
    business = await prisma.business.update({
      where: { id: existing.id },
      data: { ownerId: owner.id, status: BusinessStatus.APPROVED },
    });
  }

  // Optional linked Venue row for catalog consistency
  const venueSlug = `${slugify(business.businessName)}-owner1`;
  let venue = await prisma.venue.findFirst({ where: { slug: venueSlug, deletedAt: null } });
  if (!venue) {
    if (!city) throw new Error('No city found for venue create');
    venue = await prisma.venue.create({
      data: {
        name: business.businessName,
        slug: venueSlug,
        type: VenueType.LAWN,
        status: VenueStatus.APPROVED,
        description: business.description || 'Emerald Lakeside Lawn',
        shortDescription: business.shortDescription,
        address: business.address,
        pincode: business.pincode,
        latitude: 12.9698,
        longitude: 77.75,
        capacityMin: business.capacityMin || 150,
        capacityMax: business.capacityMax || 800,
        basePrice: business.basePrice || 275000,
        ownerId: owner.id,
        cityId: city.id,
        businessId: business.id,
        approvedAt: new Date(),
        contactPhone: owner.phone || '9888800002',
        contactEmail: owner.email,
      },
    });
  } else if (!venue.businessId) {
    venue = await prisma.venue.update({
      where: { id: venue.id },
      data: { businessId: business.id, ownerId: owner.id },
    });
  }

  const customers = await prisma.user.findMany({
    where: { role: 'CUSTOMER', deletedAt: null },
    take: 12,
    orderBy: { createdAt: 'asc' },
  });
  if (customers.length === 0) throw new Error('No customers found');

  // Wipe previous demo rows for this business so re-runs stay clean
  await prisma.payment.deleteMany({ where: { booking: { businessId: business.id } } });
  await prisma.invoice.deleteMany({ where: { booking: { businessId: business.id } } });
  await prisma.bookingStatusHistory.deleteMany({ where: { booking: { businessId: business.id } } });
  await prisma.booking.deleteMany({ where: { businessId: business.id } });
  await prisma.lead.deleteMany({ where: { businessId: business.id } });
  await prisma.task.deleteMany({ where: { businessId: business.id } });
  await prisma.businessStaff.deleteMany({ where: { businessId: business.id } });
  await prisma.inventoryItem.deleteMany({ where: { businessId: business.id } });

  const lawnBookings: Array<{
    status: BookingStatus;
    eventType: EventType;
    guestCount: number;
    subtotal: number;
    daysAhead: number;
    firstName: string;
    note: string;
    paidRatio: number;
  }> = [
    {
      status: BookingStatus.CONFIRMED,
      eventType: EventType.RECEPTION,
      guestCount: 420,
      subtotal: 480000,
      daysAhead: 18,
      firstName: 'Meera',
      note: 'Lakeside mandap + fairy lights',
      paidRatio: 0.3,
    },
    {
      status: BookingStatus.PENDING_OWNER_APPROVAL,
      eventType: EventType.ENGAGEMENT,
      guestCount: 220,
      subtotal: 210000,
      daysAhead: 35,
      firstName: 'Arjun',
      note: 'Outdoor engagement — waiting owner quote',
      paidRatio: 0,
    },
    {
      status: BookingStatus.IN_PROGRESS,
      eventType: EventType.WEDDING,
      guestCount: 650,
      subtotal: 920000,
      daysAhead: 2,
      firstName: 'Sneha',
      note: 'Full lawn wedding — event week',
      paidRatio: 0.7,
    },
    {
      status: BookingStatus.FULLY_PAID,
      eventType: EventType.CORPORATE,
      guestCount: 180,
      subtotal: 195000,
      daysAhead: 55,
      firstName: 'Vikram',
      note: 'Product launch on lawn deck',
      paidRatio: 1,
    },
    {
      status: BookingStatus.INQUIRY,
      eventType: EventType.BIRTHDAY,
      guestCount: 120,
      subtotal: 95000,
      daysAhead: 70,
      firstName: 'Nisha',
      note: '50th birthday lawn dinner',
      paidRatio: 0,
    },
  ];

  for (let i = 0; i < lawnBookings.length; i++) {
    const spec = lawnBookings[i]!;
    const customer = customers[i % customers.length]!;
    const eventDate = new Date();
    eventDate.setDate(eventDate.getDate() + spec.daysAhead);
    eventDate.setHours(0, 0, 0, 0);
    const gst = calculateGST(spec.subtotal);
    const totalAmount = gst.total;
    const paidAmount = totalAmount * spec.paidRatio;

    const booking = await prisma.booking.create({
      data: {
        bookingNumber: generateBookingNumber(),
        customerId: customer.id,
        businessId: business.id,
        venueId: venue.id,
        eventType: spec.eventType,
        eventDate,
        eventStartTime: '17:00',
        eventEndTime: '23:30',
        guestCount: spec.guestCount,
        status: spec.status,
        subtotal: spec.subtotal,
        taxAmount: gst.cgst + gst.sgst + gst.igst,
        totalAmount,
        paidAmount,
        advancePercent: 30,
        specialRequests: spec.note,
        internalNotes: `Seed · Emerald Lakeside · ${spec.firstName}`,
      },
    });

    await prisma.bookingStatusHistory.create({
      data: { bookingId: booking.id, toStatus: BookingStatus.INQUIRY, reason: 'Walk-in / phone' },
    });
    await prisma.bookingStatusHistory.create({
      data: {
        bookingId: booking.id,
        fromStatus: BookingStatus.INQUIRY,
        toStatus: spec.status,
        reason: 'Seeded lawn venue status',
      },
    });

    if (spec.status !== BookingStatus.INQUIRY && spec.status !== BookingStatus.PENDING_OWNER_APPROVAL) {
      const invoice = await prisma.invoice.create({
        data: {
          invoiceNumber: generateInvoiceNumber(),
          bookingId: booking.id,
          status:
            spec.paidRatio >= 1
              ? InvoiceStatus.PAID
              : spec.paidRatio > 0
                ? InvoiceStatus.SENT
                : InvoiceStatus.DRAFT,
          subtotal: spec.subtotal,
          cgstAmount: gst.cgst,
          sgstAmount: gst.sgst,
          totalAmount,
          billingName: `${customer.firstName} ${customer.lastName}`,
          billingAddress: 'Whitefield, Bangalore',
          paidAt: spec.paidRatio >= 1 ? new Date() : null,
        },
      });

      if (spec.paidRatio > 0) {
        await prisma.payment.create({
          data: {
            paymentNumber: generatePaymentNumber(),
            bookingId: booking.id,
            userId: customer.id,
            invoiceId: invoice.id,
            amount: paidAmount,
            status: PaymentStatus.COMPLETED,
            method: PaymentMethod.UPI,
            type: spec.paidRatio >= 1 ? PaymentType.FULL : PaymentType.ADVANCE,
            commissionAmount: paidAmount * 0.12,
            vendorPayout: paidAmount * 0.88,
            paidAt: new Date(),
          },
        });
      }
    }
  }

  const lawnLeads = [
    { firstName: 'Kabir', lastName: 'Malhotra', status: LeadStatus.NEW, budget: 450000, eventType: EventType.WEDDING },
    { firstName: 'Ananya', lastName: 'Iyer', status: LeadStatus.NEGOTIATION, budget: 280000, eventType: EventType.RECEPTION },
    { firstName: 'Rohit', lastName: 'Desai', status: LeadStatus.QUOTATION_SENT, budget: 160000, eventType: EventType.CORPORATE },
  ];
  for (const lead of lawnLeads) {
    await prisma.lead.create({
      data: {
        leadNumber: generateLeadNumber(),
        firstName: lead.firstName,
        lastName: lead.lastName,
        phone: `97${String(Math.floor(10000000 + Math.random() * 89999999))}`,
        email: `${lead.firstName.toLowerCase()}.${lead.lastName.toLowerCase()}@example.com`,
        status: lead.status,
        source: LeadSource.WALK_IN,
        businessId: business.id,
        venueId: venue.id,
        assigneeId: owner.id,
        eventType: lead.eventType,
        eventDate: new Date(Date.now() + 40 * 86400000),
        guestCount: 300,
        budget: lead.budget,
        notes: 'Lawn venue lead — Emerald Lakeside',
      },
    });
  }

  await prisma.businessStaff.createMany({
    data: [
      {
        businessId: business.id,
        name: 'Farhan Qureshi',
        phone: '9876500301',
        role: 'LAWN_MANAGER',
        status: StaffStatus.ACTIVE,
        notes: 'Outdoor ops lead',
      },
      {
        businessId: business.id,
        name: 'Divya Krishnan',
        phone: '9876500302',
        role: 'DECOR_COORDINATOR',
        status: StaffStatus.ACTIVE,
      },
    ],
  });

  await prisma.inventoryItem.createMany({
    data: [
      {
        businessId: business.id,
        name: 'Outdoor canopy (20x40)',
        category: 'Structure',
        quantity: 6,
        unit: 'pcs',
        reorderLevel: 2,
        unitCost: 18000,
      },
      {
        businessId: business.id,
        name: 'String light reels',
        category: 'Lighting',
        quantity: 40,
        unit: 'reels',
        reorderLevel: 10,
        unitCost: 1200,
      },
      {
        businessId: business.id,
        name: 'Garden chairs (white)',
        category: 'Seating',
        quantity: 500,
        unit: 'pcs',
        reorderLevel: 100,
        unitCost: 450,
      },
    ],
  });

  await prisma.task.createMany({
    data: [
      {
        businessId: business.id,
        assigneeId: owner.id,
        title: 'Confirm generator backup for Sneha wedding',
        priority: TaskPriority.URGENT,
        status: TaskStatus.IN_PROGRESS,
        dueAt: new Date(Date.now() + 1 * 86400000),
      },
      {
        businessId: business.id,
        assigneeId: owner.id,
        title: 'Quote fairy-light upgrade for Meera reception',
        priority: TaskPriority.HIGH,
        status: TaskStatus.PENDING,
        dueAt: new Date(Date.now() + 3 * 86400000),
      },
    ],
  });

  // Ensure first venue also has a couple of tagged staff/inventory so switcher contrast is obvious
  const firstBiz = await prisma.business.findFirst({
    where: {
      ownerId: owner.id,
      deletedAt: null,
      NOT: { id: business.id },
    },
    orderBy: { createdAt: 'asc' },
  });

  if (firstBiz) {
    const staffCount = await prisma.businessStaff.count({
      where: { businessId: firstBiz.id, deletedAt: null },
    });
    if (staffCount === 0) {
      await prisma.businessStaff.create({
        data: {
          businessId: firstBiz.id,
          name: 'Ramesh Pillai',
          phone: '9876500101',
          role: 'HALL_MANAGER',
          status: StaffStatus.ACTIVE,
          notes: 'Indoor banquet lead',
        },
      });
    }
    const invCount = await prisma.inventoryItem.count({
      where: { businessId: firstBiz.id, deletedAt: null },
    });
    if (invCount === 0) {
      await prisma.inventoryItem.createMany({
        data: [
          {
            businessId: firstBiz.id,
            name: 'Banquet round tables',
            category: 'Furniture',
            quantity: 80,
            unit: 'pcs',
            reorderLevel: 20,
            unitCost: 3500,
          },
          {
            businessId: firstBiz.id,
            name: 'Stage LED panels',
            category: 'AV',
            quantity: 12,
            unit: 'pcs',
            reorderLevel: 4,
            unitCost: 22000,
          },
        ],
      });
    }

    const banquetLeadCount = await prisma.lead.count({
      where: { businessId: firstBiz.id, deletedAt: null },
    });
    if (banquetLeadCount < 2) {
      await prisma.lead.createMany({
        data: [
          {
            leadNumber: generateLeadNumber(),
            firstName: 'Deepak',
            lastName: 'Rao',
            phone: '9765011001',
            email: 'deepak.rao@example.com',
            status: LeadStatus.CONTACTED,
            source: LeadSource.PHONE,
            businessId: firstBiz.id,
            assigneeId: owner.id,
            eventType: EventType.WEDDING,
            eventDate: new Date(Date.now() + 50 * 86400000),
            guestCount: 350,
            budget: 650000,
            notes: 'Banquet hall lead — Royal Orchid',
          },
          {
            leadNumber: generateLeadNumber(),
            firstName: 'Pooja',
            lastName: 'Sethi',
            phone: '9765011002',
            email: 'pooja.sethi@example.com',
            status: LeadStatus.NEW,
            source: LeadSource.WEBSITE,
            businessId: firstBiz.id,
            assigneeId: owner.id,
            eventType: EventType.CORPORATE,
            eventDate: new Date(Date.now() + 25 * 86400000),
            guestCount: 200,
            budget: 220000,
            notes: 'Corporate conference inquiry',
          },
        ],
      });
    }

    const banquetTaskCount = await prisma.task.count({
      where: { businessId: firstBiz.id, deletedAt: null },
    });
    if (banquetTaskCount === 0) {
      await prisma.task.create({
        data: {
          businessId: firstBiz.id,
          assigneeId: owner.id,
          title: 'Follow up Deepak wedding deposit',
          priority: TaskPriority.HIGH,
          status: TaskStatus.PENDING,
          dueAt: new Date(Date.now() + 2 * 86400000),
        },
      });
    }
  }

  const owned = await prisma.business.findMany({
    where: { ownerId: owner.id, deletedAt: null },
    select: { id: true, businessName: true, status: true },
    orderBy: { businessName: 'asc' },
  });

  console.log('✅ Multi-venue seed ready for owner1');
  console.log('   Venues:');
  for (const b of owned) {
    const bookings = await prisma.booking.count({
      where: { businessId: b.id, deletedAt: null },
    });
    console.log(`   · ${b.businessName} (${b.status}) — ${bookings} bookings`);
  }
  console.log('   Login: owner1@evanto.co.in / Password@123');
  console.log('   Switch between venues in the header to compare data.');

  // Keep SaaS tenant mapping in sync when this script adds venues
  try {
    const { seedSaas } = await import('./seed-saas');
    await seedSaas(prisma);
  } catch (err) {
    console.warn(
      '⚠️  SaaS legacy mapping skipped (run pnpm db:seed-saas after migrate):',
      err instanceof Error ? err.message : err,
    );
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
