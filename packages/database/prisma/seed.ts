import { PrismaClient, UserRole, VenueType, VenueStatus, BookingStatus, EventType, VendorCategory, PackageType, LeadStatus, LeadSource, InvoiceStatus, PaymentStatus, PaymentMethod, PaymentType, BusinessType, BusinessStatus } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { faker } from '@faker-js/faker';
import { INDIAN_CITIES, VENUE_NAMES, CUSTOMER_NAMES, slugify, generateBookingNumber, generateInvoiceNumber, generatePaymentNumber, generateLeadNumber, calculateGST, getVenueImageUrl, getBlogImageUrl } from '@venue-manager/utils';
import { seedSaas } from './seed-saas';

const prisma = new PrismaClient();

const AMENITIES = [
  'AC', 'Parking', 'Valet Parking', 'WiFi', 'Generator Backup', 'Bridal Room',
  'Green Room', 'Stage', 'Sound System', 'DJ Console', 'Projector', 'LED Screen',
  'Dance Floor', 'Garden Area', 'Swimming Pool', 'Kids Play Area', 'Wheelchair Access',
  'In-house Catering', 'Outside Catering Allowed', 'Alcohol Allowed', 'Decoration',
];

const EVENT_TYPES: EventType[] = ['WEDDING', 'RECEPTION', 'BIRTHDAY', 'CORPORATE', 'CONFERENCE', 'ENGAGEMENT', 'ANNIVERSARY', 'OTHER'];
const VENUE_TYPES: VenueType[] = ['BANQUET_HALL', 'CONVENTION_CENTER', 'LAWN', 'HOTEL', 'RESORT', 'RESTAURANT', 'AUDITORIUM'];

/** Wipe all app tables so seed is safe to re-run */
async function resetDatabase() {
  const tables = await prisma.$queryRaw<Array<{ tablename: string }>>`
    SELECT tablename
    FROM pg_tables
    WHERE schemaname = 'public'
      AND tablename NOT IN ('_prisma_migrations')
  `;

  if (tables.length === 0) return;

  const tableList = tables.map(({ tablename }) => `"${tablename}"`).join(', ');
  await prisma.$executeRawUnsafe(`TRUNCATE TABLE ${tableList} RESTART IDENTITY CASCADE`);
}

async function main() {
  console.log('🌱 Starting seed...');

  console.log('🧹 Clearing existing data...');
  await resetDatabase();

  const passwordHash = await bcrypt.hash('Password@123', 12);

  // ─── Super Admin ─────────────────────────────────────────────
  const admin = await prisma.user.create({
    data: {
      email: 'admin@evanto.co.in',
      passwordHash,
      firstName: 'Super',
      lastName: 'Admin',
      phone: '9876543210',
      role: UserRole.SUPER_ADMIN,
      status: 'ACTIVE',
      emailVerified: true,
      phoneVerified: true,
    },
  });
  console.log('✅ Admin created');

  // ─── Sales Executive ─────────────────────────────────────────
  // ─── Sales Executive ─────────────────────────────────────────
  const sales = await prisma.user.create({
    data: {
      email: 'sales1@evanto.co.in',
      passwordHash,
      firstName: 'Aisha',
      lastName: 'Khan',
      phone: '9876543211',
      role: UserRole.SALES_EXECUTIVE,
      status: 'ACTIVE',
      emailVerified: true,
      phoneVerified: true,
      salesExecutiveProfile: {
        create: {
          assignedCity: 'Bangalore',
          assignedArea: 'Koramangala',
          status: 'ACTIVE',
        },
      },
    },
  });
  const salesEmpCode = await prisma.$queryRaw<Array<{ code: string }>>`
    SELECT next_employee_code() AS code
  `;
  await prisma.employee.create({
    data: {
      userId: sales.id,
      employeeCode: salesEmpCode[0]!.code,
      role: UserRole.SALES_EXECUTIVE,
      status: 'ACTIVE',
    },
  });
  console.log(`✅ Sales executive created (${sales.email}) — ${salesEmpCode[0]!.code}`);

  // ─── Lead Executive (Booking Concierge) ──────────────────────
  const leadExec = await prisma.user.create({
    data: {
      email: 'lead1@evanto.co.in',
      passwordHash,
      firstName: 'Priya',
      lastName: 'Sharma',
      phone: '9876543217',
      role: UserRole.LEAD_EXECUTIVE,
      status: 'ACTIVE',
      emailVerified: true,
      phoneVerified: true,
      leadExecutiveProfile: {
        create: {
          department: 'Booking Concierge',
          city: 'Bangalore',
          state: 'Karnataka',
          languagesKnown: ['English', 'Hindi', 'Kannada'],
          shiftTiming: '10:00–19:00 IST',
          status: 'ACTIVE',
          notes: 'Demo Lead Executive for Booking Concierge portal',
        },
      },
    },
  });
  const leadEmpCode = await prisma.$queryRaw<Array<{ code: string }>>`
    SELECT next_employee_code() AS code
  `;
  await prisma.employee.create({
    data: {
      userId: leadExec.id,
      employeeCode: leadEmpCode[0]!.code,
      role: UserRole.LEAD_EXECUTIVE,
      status: 'ACTIVE',
    },
  });
  console.log(`✅ Lead executive created (${leadExec.email}) — ${leadEmpCode[0]!.code}`);

  // ─── Pending businesses (Phase 2 sales / venue approval queue) ─
  const pendingBusinessSeeds = [
    {
      businessName: 'Koramangala Crown Banquets',
      city: 'Bangalore',
      state: 'Karnataka',
      pincode: '560034',
      status: BusinessStatus.PENDING_VERIFICATION,
      venueType: VenueType.BANQUET_HALL,
      capacityMax: 450,
      basePrice: 185000,
    },
    {
      businessName: 'Hyderabad Pearl Lawn',
      city: 'Hyderabad',
      state: 'Telangana',
      pincode: '500034',
      status: BusinessStatus.PENDING_VERIFICATION,
      venueType: VenueType.LAWN,
      capacityMax: 800,
      basePrice: 220000,
    },
    {
      businessName: 'Mumbai Marina Convention',
      city: 'Mumbai',
      state: 'Maharashtra',
      pincode: '400001',
      status: BusinessStatus.PENDING_VERIFICATION,
      venueType: VenueType.CONVENTION_CENTER,
      capacityMax: 1200,
      basePrice: 450000,
    },
    {
      businessName: 'Delhi Heritage Halls',
      city: 'Delhi',
      state: 'Delhi',
      pincode: '110001',
      status: BusinessStatus.CHANGES_REQUESTED,
      venueType: VenueType.HOTEL,
      capacityMax: 350,
      basePrice: 275000,
      changeRequestNotes: 'Please upload GST certificate and clearer hall photos.',
    },
    {
      businessName: 'Chennai Seaside Resorts',
      city: 'Chennai',
      state: 'Tamil Nadu',
      pincode: '600001',
      status: BusinessStatus.PENDING_VERIFICATION,
      venueType: VenueType.RESORT,
      capacityMax: 600,
      basePrice: 310000,
    },
  ] as const;

  for (const [idx, seedBiz] of pendingBusinessSeeds.entries()) {
    const ownerFirst = faker.person.firstName();
    const ownerLast = faker.person.lastName();
    const slug = `${slugify(seedBiz.businessName)}-pending-${idx + 1}`;
    const business = await prisma.business.create({
      data: {
        type: BusinessType.VENUE,
        status: seedBiz.status,
        slug,
        businessName: seedBiz.businessName,
        ownerName: `${ownerFirst} ${ownerLast}`,
        ownerEmail: `pending.owner${idx + 1}@example.com`,
        ownerPhone: `91${String(800000000 + idx).slice(0, 8)}`,
        description: `${seedBiz.businessName} is a premium venue in ${seedBiz.city} awaiting platform verification.`,
        shortDescription: `Premium ${seedBiz.venueType.replace(/_/g, ' ').toLowerCase()} in ${seedBiz.city}`,
        address: faker.location.streetAddress({ useFullAddress: true }),
        city: seedBiz.city,
        state: seedBiz.state,
        pincode: seedBiz.pincode,
        capacityMin: 80,
        capacityMax: seedBiz.capacityMax,
        basePrice: seedBiz.basePrice,
        venueType: seedBiz.venueType,
        gstNumber: `29${faker.string.alphanumeric(10).toUpperCase()}`,
        changeRequestNotes:
          'changeRequestNotes' in seedBiz ? seedBiz.changeRequestNotes : undefined,
        onboardedById: sales.id,
        images: {
          create: [
            {
              url: getVenueImageUrl(900 + idx),
              isPrimary: true,
              sortOrder: 0,
              caption: 'Main hall',
            },
          ],
        },
        verifications: {
          create: [
            {
              fromStatus: null,
              toStatus: BusinessStatus.PENDING_VERIFICATION,
              action: 'SUBMITTED',
              notes: 'Seeded pending business for Phase 2 demo',
              actorId: sales.id,
            },
            ...(seedBiz.status === BusinessStatus.CHANGES_REQUESTED
              ? [
                  {
                    fromStatus: BusinessStatus.PENDING_VERIFICATION,
                    toStatus: BusinessStatus.CHANGES_REQUESTED,
                    action: 'REQUEST_CHANGES',
                    notes:
                      'changeRequestNotes' in seedBiz
                        ? seedBiz.changeRequestNotes
                        : 'Please revise submission',
                    actorId: admin.id,
                  },
                ]
              : []),
          ],
        },
      },
    });
    void business;
  }
  console.log(`✅ ${pendingBusinessSeeds.length} pending businesses created for sales queue`);

  // ─── Cities ──────────────────────────────────────────────────
  const cities = await Promise.all(
    INDIAN_CITIES.map((c) =>
      prisma.city.create({
        data: {
          name: c.name,
          state: c.state,
          slug: c.slug,
          isPopular: ['bangalore', 'hyderabad', 'delhi', 'mumbai', 'chennai'].includes(c.slug),
          latitude: faker.location.latitude({ min: 8, max: 35 }),
          longitude: faker.location.longitude({ min: 68, max: 88 }),
        },
      }),
    ),
  );
  console.log(`✅ ${cities.length} cities created`);

  // ─── Areas (Phase 7 marketplace neighborhoods) ────────────────
  const AREA_SEEDS: Record<string, string[]> = {
    bangalore: ['Koramangala', 'Indiranagar', 'Whitefield', 'Jayanagar'],
    hyderabad: ['Banjara Hills', 'Gachibowli', 'Hitech City'],
    mumbai: ['Andheri', 'Bandra', 'Powai'],
    delhi: ['Connaught Place', 'Saket', 'Dwarka'],
    chennai: ['T Nagar', 'Anna Nagar', 'OMR'],
  };
  let areaCount = 0;
  for (const city of cities) {
    const names = AREA_SEEDS[city.slug] || [`${city.name} Central`, `${city.name} North`];
    for (const [idx, name] of names.entries()) {
      await prisma.area.create({
        data: {
          name,
          slug: slugify(name),
          cityId: city.id,
          isPopular: idx === 0,
        },
      });
      areaCount += 1;
    }
  }
  console.log(`✅ ${areaCount} areas created`);

  // ─── Amenities ─────────────────────────────────────────────
  const amenities = await Promise.all(
    AMENITIES.map((name) => prisma.amenity.create({ data: { name, icon: name.toLowerCase().replace(/\s/g, '-') } })),
  );
  console.log(`✅ ${amenities.length} amenities created`);

  // ─── Venue Owners ────────────────────────────────────────────
  const owners = await Promise.all(
    Array.from({ length: 30 }, (_, i) =>
      prisma.user.create({
        data: {
          email: `owner${i + 1}@evanto.co.in`,
          passwordHash,
          firstName: faker.person.firstName(),
          lastName: faker.person.lastName(),
          phone: `98${String(10000000 + i).slice(0, 8)}`,
          role: UserRole.VENUE_OWNER,
          status: 'ACTIVE',
          emailVerified: true,
          phoneVerified: true,
        },
      }),
    ),
  );
  console.log(`✅ ${owners.length} venue owners created`);

  // ─── Customers ───────────────────────────────────────────────
  const customers = await Promise.all(
    Array.from({ length: 100 }, (_, i) => {
      const name = CUSTOMER_NAMES[i % CUSTOMER_NAMES.length]!;
      return prisma.user.create({
        data: {
          email: `customer${i + 1}@example.com`,
          passwordHash,
          firstName: name.firstName,
          lastName: name.lastName,
          phone: `97${String(10000000 + i).slice(0, 8)}`,
          role: UserRole.CUSTOMER,
          status: 'ACTIVE',
          emailVerified: true,
          phoneVerified: true,
        },
      });
    }),
  );
  console.log(`✅ ${customers.length} customers created`);

  // ─── Vendors ─────────────────────────────────────────────────
  const vendorUsers = await Promise.all(
    Array.from({ length: 50 }, (_, i) =>
      prisma.user.create({
        data: {
          email: `vendor${i + 1}@evanto.co.in`,
          passwordHash,
          firstName: faker.person.firstName(),
          lastName: faker.person.lastName(),
          phone: `96${String(10000000 + i).slice(0, 8)}`,
          role: UserRole.VENDOR,
          status: 'ACTIVE',
          emailVerified: true,
          phoneVerified: true,
        },
      }),
    ),
  );

  const vendorCategories = Object.values(VendorCategory);
  const vendors = await Promise.all(
    vendorUsers.map((user, i) =>
      prisma.vendor.create({
        data: {
          userId: user.id,
          businessName: `${faker.company.name()} ${vendorCategories[i % vendorCategories.length]}`,
          category: vendorCategories[i % vendorCategories.length]!,
          description: faker.company.catchPhrase(),
          status: 'APPROVED',
          gstNumber: `29${faker.string.alphanumeric(10).toUpperCase()}`,
          city: cities[i % cities.length]!.name,
          approvedAt: new Date(),
        },
      }),
    ),
  );
  console.log(`✅ ${vendors.length} vendors created`);

  for (const vendor of vendors) {
    await prisma.vendorService.createMany({
      data: [
        {
          vendorId: vendor.id,
          name: 'Essential package',
          description: 'Core service for standard events',
          basePrice: faker.number.int({ min: 15000, max: 80000 }),
          unit: 'per_event',
        },
        {
          vendorId: vendor.id,
          name: 'Premium package',
          description: 'Upgraded service with add-ons',
          basePrice: faker.number.int({ min: 40000, max: 150000 }),
          unit: 'per_event',
        },
      ],
    });
  }
  console.log('✅ Vendor services created');

  // ─── Venues ──────────────────────────────────────────────────
  const venues = [];
  for (let i = 0; i < 80; i++) {
    const name = VENUE_NAMES[i % VENUE_NAMES.length]! + (i >= VENUE_NAMES.length ? ` ${cities[i % cities.length]!.name}` : '');
    const city = cities[i % cities.length]!;
    const owner = owners[i % owners.length]!;
    const capacityMin = faker.number.int({ min: 50, max: 200 });
    const capacityMax = capacityMin + faker.number.int({ min: 100, max: 800 });
    const basePrice = faker.number.int({ min: 50000, max: 500000 });

    const venue = await prisma.venue.create({
      data: {
        name,
        slug: slugify(name) + `-${i}`,
        description: `${name} is a premier ${VENUE_TYPES[i % VENUE_TYPES.length]!.replace(/_/g, ' ').toLowerCase()} in ${city.name}, perfect for weddings, corporate events, and celebrations. Featuring world-class amenities, elegant interiors, and exceptional service.`,
        shortDescription: `Premium venue in ${city.name} for up to ${capacityMax} guests`,
        type: VENUE_TYPES[i % VENUE_TYPES.length]!,
        status: VenueStatus.APPROVED,
        address: faker.location.streetAddress({ useFullAddress: true }),
        pincode: faker.location.zipCode('######'),
        latitude: faker.location.latitude({ min: 12, max: 28 }),
        longitude: faker.location.longitude({ min: 72, max: 88 }),
        capacityMin,
        capacityMax,
        areaSqFt: faker.number.int({ min: 5000, max: 50000 }),
        basePrice,
        rating: parseFloat(faker.number.float({ min: 3.5, max: 5, fractionDigits: 1 }).toFixed(1)),
        reviewCount: faker.number.int({ min: 5, max: 150 }),
        isFeatured: i < 12,
        isTrending: i < 8 || (i >= 20 && i < 28),
        ownerId: owner.id,
        cityId: city.id,
        approvedAt: faker.date.past({ years: 1 }),
        contactPhone: `98${faker.string.numeric(8)}`,
        contactEmail: `bookings@${slugify(name)}.co.in`,
        gstNumber: `29${faker.string.alphanumeric(10).toUpperCase()}`,
        bookingCount: faker.number.int({ min: 10, max: 200 }),
        viewCount: faker.number.int({ min: 500, max: 10000 }),
      },
    });

    // Images
    const imageCount = faker.number.int({ min: 4, max: 8 });
    for (let j = 0; j < imageCount; j++) {
      await prisma.venueImage.create({
        data: {
          venueId: venue.id,
          url: getVenueImageUrl(i * 10 + j),
          isPrimary: j === 0,
          sortOrder: j,
          caption: j === 0 ? 'Main Hall' : faker.helpers.arrayElement(['Garden View', 'Stage Setup', 'Dining Area', 'Entrance', 'Night View']),
        },
      });
    }

    // Amenities
    const venueAmenities = faker.helpers.arrayElements(amenities, faker.number.int({ min: 5, max: 12 }));
    for (const amenity of venueAmenities) {
      await prisma.venueAmenity.create({ data: { venueId: venue.id, amenityId: amenity.id } });
    }

    // Packages
    const packageTypes: PackageType[] = ['VENUE', 'DECOR', 'CATERING', 'COMBO'];
    for (const pkgType of packageTypes) {
      await prisma.package.create({
        data: {
          name: `${pkgType} Package - ${name}`,
          type: pkgType,
          price: basePrice * faker.number.float({ min: 0.5, max: 2, fractionDigits: 1 }),
          venueId: venue.id,
          minGuests: capacityMin,
          maxGuests: capacityMax,
          description: `Complete ${pkgType.toLowerCase()} package for your event`,
          isActive: true,
          isPopular: faker.datatype.boolean(0.3),
        },
      });
    }

    venues.push(venue);
  }
  console.log(`✅ ${venues.length} venues created`);

  // ─── Approved businesses (Phase 3 marketplace book path) ─────
  const venueBusinessIds = new Map<string, string>();
  let approvedBusinessCount = 0;
  for (let i = 0; i < 8; i++) {
    const venue = venues[i]!;
    // Give owner1 (owners[0]) two venues so multi-venue CRM is demoable
    const owner = i === 1 ? owners[0]! : owners[i % owners.length]!;
    const city = cities[i % cities.length]!;
    const bizSlug = `${venue.slug}-biz`;
    const business = await prisma.business.create({
      data: {
        type: BusinessType.VENUE,
        status: BusinessStatus.APPROVED,
        slug: bizSlug,
        businessName: venue.name,
        ownerName: `${owner.firstName} ${owner.lastName}`,
        ownerEmail: owner.email,
        ownerPhone: owner.phone || `98${String(20000000 + i).padStart(8, '0')}`,
        description: venue.description,
        shortDescription: venue.shortDescription,
        address: venue.address,
        city: city.name,
        state: city.state,
        pincode: venue.pincode,
        capacityMin: venue.capacityMin,
        capacityMax: venue.capacityMax,
        basePrice: venue.basePrice,
        venueType: venue.type,
        gstNumber: venue.gstNumber,
        rating: venue.rating,
        reviewCount: venue.reviewCount,
        isFeatured: venue.isFeatured,
        approvedAt: new Date(),
        approvedById: admin.id,
        ownerId: owner.id,
        onboardedById: sales.id,
        cityId: city.id,
        images: {
          create: [
            {
              url: getVenueImageUrl(200 + i),
              isPrimary: true,
              sortOrder: 0,
              caption: 'Main hall',
            },
          ],
        },
        verifications: {
          create: {
            fromStatus: BusinessStatus.PENDING_VERIFICATION,
            toStatus: BusinessStatus.APPROVED,
            action: 'APPROVE',
            notes: 'Seeded approved business for Phase 3 booking',
            actorId: admin.id,
          },
        },
      },
    });
    await prisma.venue.update({
      where: { id: venue.id },
      data: { businessId: business.id },
    });
    venueBusinessIds.set(venue.id, business.id);
    approvedBusinessCount++;
  }
  console.log(`✅ ${approvedBusinessCount} approved businesses linked to venues`);

  // ─── Coupons ─────────────────────────────────────────────────
  const coupons = await Promise.all([
    prisma.coupon.create({
      data: {
        code: 'WELCOME10',
        description: '10% off on first booking',
        discountType: 'percentage',
        discountValue: 10,
        minOrderValue: 50000,
        maxDiscount: 25000,
        usageLimit: 1000,
        validFrom: new Date('2024-01-01'),
        validUntil: new Date('2026-12-31'),
      },
    }),
    prisma.coupon.create({
      data: {
        code: 'SUMMER25',
        description: '₹25,000 off summer bookings',
        discountType: 'fixed',
        discountValue: 25000,
        minOrderValue: 100000,
        validFrom: new Date('2025-04-01'),
        validUntil: new Date('2025-08-31'),
      },
    }),
  ]);
  console.log(`✅ ${coupons.length} coupons created`);

  // ─── Bookings ────────────────────────────────────────────────
  const bookingStatuses: BookingStatus[] = [
    'CONFIRMED',
    'FULLY_PAID',
    'COMPLETED',
    'PARTIALLY_PAID',
    'PENDING_OWNER_APPROVAL',
    'CANCELLED',
  ];
  let bookingCount = 0;

  for (let i = 0; i < 300; i++) {
    const venue = venues[i % venues.length]!;
    const customer = customers[i % customers.length]!;
    const guestCount = faker.number.int({ min: venue.capacityMin, max: Math.min(venue.capacityMax, venue.capacityMin + 200) });
    const subtotal = Number(venue.basePrice) + guestCount * faker.number.int({ min: 200, max: 800 });
    const discountAmount = faker.datatype.boolean(0.2) ? subtotal * 0.1 : 0;
    const taxableAmount = subtotal - discountAmount;
    const gst = calculateGST(taxableAmount);
    const totalAmount = gst.total;
    const status = bookingStatuses[i % bookingStatuses.length]!;
    const paidPercent = status === 'FULLY_PAID' || status === 'COMPLETED' ? 1 : status === 'PARTIALLY_PAID' ? 0.5 : status === 'CONFIRMED' ? 0.3 : 0;
    const eventDate = faker.date.between({ from: '2024-06-01', to: '2026-06-01' });

    const booking = await prisma.booking.create({
      data: {
        bookingNumber: generateBookingNumber(),
        customerId: customer.id,
        venueId: venue.id,
        businessId: venueBusinessIds.get(venue.id) || undefined,
        eventType: EVENT_TYPES[i % EVENT_TYPES.length]!,
        eventDate,
        eventStartTime: '18:00',
        eventEndTime: '23:00',
        guestCount,
        status,
        subtotal,
        taxAmount: gst.cgst + gst.sgst + gst.igst,
        discountAmount,
        totalAmount,
        paidAmount: totalAmount * paidPercent,
        advancePercent: 30,
        specialRequests: faker.datatype.boolean(0.3) ? faker.lorem.sentence() : null,
        completedAt: status === 'COMPLETED' ? faker.date.recent({ days: 30 }) : null,
        cancelledAt: status === 'CANCELLED' ? faker.date.recent({ days: 60 }) : null,
        cancelReason: status === 'CANCELLED' ? faker.helpers.arrayElement(['Change of plans', 'Budget constraints', 'Date conflict']) : null,
      },
    });

    await prisma.bookingStatusHistory.create({
      data: { bookingId: booking.id, toStatus: 'INQUIRY', reason: 'Initial inquiry' },
    });
    await prisma.bookingStatusHistory.create({
      data: { bookingId: booking.id, fromStatus: 'INQUIRY', toStatus: status, reason: 'Status updated' },
    });

    // Invoice
    const invoice = await prisma.invoice.create({
      data: {
        invoiceNumber: generateInvoiceNumber(),
        bookingId: booking.id,
        status: paidPercent >= 1 ? InvoiceStatus.PAID : paidPercent > 0 ? InvoiceStatus.SENT : InvoiceStatus.DRAFT,
        subtotal: taxableAmount,
        cgstAmount: gst.cgst,
        sgstAmount: gst.sgst,
        totalAmount,
        billingName: `${customer.firstName} ${customer.lastName}`,
        billingAddress: faker.location.streetAddress({ useFullAddress: true }),
        paidAt: paidPercent >= 1 ? faker.date.recent({ days: 30 }) : null,
      },
    });

    // Payment
    if (paidPercent > 0) {
      await prisma.payment.create({
        data: {
          paymentNumber: generatePaymentNumber(),
          bookingId: booking.id,
          userId: customer.id,
          invoiceId: invoice.id,
          amount: totalAmount * paidPercent,
          status: PaymentStatus.COMPLETED,
          method: faker.helpers.arrayElement([PaymentMethod.RAZORPAY, PaymentMethod.UPI, PaymentMethod.CARD]),
          type: paidPercent >= 1 ? PaymentType.FULL : PaymentType.ADVANCE,
          commissionAmount: (totalAmount * paidPercent) * 0.12,
          vendorPayout: (totalAmount * paidPercent) * 0.88,
          paidAt: faker.date.recent({ days: 60 }),
        },
      });
    }

    // Availability slot
    await prisma.availabilitySlot.create({
      data: {
        venueId: venue.id,
        date: eventDate,
        isAvailable: false,
        bookingId: booking.id,
      },
    }).catch(() => {});

    bookingCount++;
  }
  console.log(`✅ ${bookingCount} bookings created`);

  // Extra pending approvals for owner1 CRM demo (Phase 4)
  const owner1BusinessId = venueBusinessIds.get(venues[0]!.id);
  if (owner1BusinessId) {
    for (let i = 0; i < 4; i++) {
      const customer = customers[i]!;
      const eventDate = faker.date.soon({ days: 60 + i * 7 });
      const subtotal = 150000 + i * 25000;
      const gst = calculateGST(subtotal);
      const booking = await prisma.booking.create({
        data: {
          bookingNumber: generateBookingNumber(),
          customerId: customer.id,
          venueId: venues[0]!.id,
          businessId: owner1BusinessId,
          eventType: EVENT_TYPES[i % EVENT_TYPES.length]!,
          eventDate,
          eventStartTime: '18:00',
          eventEndTime: '23:00',
          guestCount: 150 + i * 25,
          status: 'PENDING_OWNER_APPROVAL',
          subtotal,
          taxAmount: gst.cgst + gst.sgst + gst.igst,
          totalAmount: gst.total,
          paidAmount: 0,
          advancePercent: 30,
          specialRequests: 'Seeded pending owner approval for CRM demo',
        },
      });
      await prisma.bookingStatusHistory.create({
        data: {
          bookingId: booking.id,
          toStatus: 'PENDING_OWNER_APPROVAL',
          reason: 'Customer inquiry submitted',
        },
      });
    }
    console.log('✅ 4 pending owner-approval bookings created for owner1');
  }

  // ─── Reviews ─────────────────────────────────────────────────
  const completedBookings = await prisma.booking.findMany({
    where: { status: { in: ['COMPLETED', 'FULLY_PAID'] } },
    take: 120,
  });

  for (const booking of completedBookings) {
    await prisma.review.create({
      data: {
        venueId: booking.venueId,
        userId: booking.customerId,
        bookingId: booking.id,
        rating: faker.number.int({ min: 3, max: 5 }),
        title: faker.helpers.arrayElement(['Amazing venue!', 'Great experience', 'Highly recommended', 'Beautiful place', 'Perfect for our event']),
        comment: faker.lorem.paragraphs(2),
        pros: faker.helpers.arrayElement(['Great ambiance', 'Excellent food', 'Helpful staff', 'Spacious', 'Good parking']),
        isVerified: true,
        isPublished: true,
      },
    }).catch(() => {});
  }
  console.log('✅ Reviews created');

  // ─── CRM Leads ───────────────────────────────────────────────
  const leadStatuses = Object.values(LeadStatus);
  for (let i = 0; i < 80; i++) {
    const name = CUSTOMER_NAMES[i % CUSTOMER_NAMES.length]!;
    await prisma.lead.create({
      data: {
        leadNumber: generateLeadNumber(),
        firstName: name.firstName,
        lastName: name.lastName,
        email: faker.internet.email({ firstName: name.firstName, lastName: name.lastName }),
        phone: `95${faker.string.numeric(8)}`,
        status: leadStatuses[i % leadStatuses.length]!,
        source: faker.helpers.arrayElement(Object.values(LeadSource)),
        venueId: venues[i % venues.length]!.id,
        assigneeId: owners[i % owners.length]!.id,
        eventType: EVENT_TYPES[i % EVENT_TYPES.length],
        eventDate: faker.date.future({ years: 1 }),
        guestCount: faker.number.int({ min: 50, max: 500 }),
        budget: faker.number.int({ min: 100000, max: 2000000 }),
        notes: faker.lorem.sentence(),
      },
    });
  }
  console.log('✅ Leads created');

  // ─── Blog Posts ──────────────────────────────────────────────
  const blogPosts = [
    { title: 'Top 10 Wedding Venues in Bangalore for 2025', slug: 'top-wedding-venues-bangalore-2025', tags: ['wedding', 'bangalore', 'venues'] },
    { title: 'How to Plan a Corporate Event on a Budget', slug: 'corporate-event-budget-planning', tags: ['corporate', 'planning', 'budget'] },
    { title: 'Complete Guide to Venue Booking in India', slug: 'venue-booking-guide-india', tags: ['guide', 'booking', 'india'] },
    { title: 'Trending Decor Themes for Indian Weddings', slug: 'trending-wedding-decor-themes', tags: ['wedding', 'decor', 'trends'] },
    { title: 'GST on Event Venues: What You Need to Know', slug: 'gst-event-venues-guide', tags: ['gst', 'tax', 'legal'] },
  ];

  for (const [idx, post] of blogPosts.entries()) {
    await prisma.blogPost.create({
      data: {
        ...post,
        excerpt: faker.lorem.paragraph(),
        content: faker.lorem.paragraphs(8),
        coverImage: getBlogImageUrl(idx),
        author: 'Evanto Team',
        isPublished: true,
        publishedAt: faker.date.recent({ days: 90 }),
        viewCount: faker.number.int({ min: 100, max: 5000 }),
      },
    });
  }
  console.log('✅ Blog posts created');

  // ─── Platform Analytics (last 90 days) ─────────────────────────
  for (let i = 90; i >= 0; i--) {
    const date = new Date();
    date.setDate(date.getDate() - i);
    date.setHours(0, 0, 0, 0);

    const dayBookings = faker.number.int({ min: 2, max: 15 });
    const dayRevenue = dayBookings * faker.number.int({ min: 80000, max: 500000 });

    await prisma.platformAnalytics.upsert({
      where: { date },
      create: {
        date,
        totalRevenue: dayRevenue,
        totalBookings: dayBookings,
        newCustomers: faker.number.int({ min: 0, max: 5 }),
        newVenues: i % 30 === 0 ? 1 : 0,
        cancelledBookings: faker.number.int({ min: 0, max: 2 }),
        refundAmount: faker.number.int({ min: 0, max: 50000 }),
        commissionEarned: dayRevenue * 0.12,
        averageOrderValue: dayRevenue / dayBookings,
        conversionRate: faker.number.float({ min: 2, max: 8, fractionDigits: 1 }),
        occupancyRate: faker.number.float({ min: 40, max: 85, fractionDigits: 1 }),
      },
      update: {},
    });
  }
  console.log('✅ Platform analytics created');

  // ─── Sample dispute (Phase 7 support inbox) ───────────────────
  const sampleBooking = await prisma.booking.findFirst({ orderBy: { createdAt: 'desc' } });
  const sampleCustomer = await prisma.user.findFirst({ where: { email: 'customer1@example.com' } });
  if (sampleBooking && sampleCustomer) {
    await prisma.dispute.create({
      data: {
        bookingId: sampleBooking.id,
        raisedBy: sampleCustomer.id,
        reason: 'Partial refund requested',
        description: 'Event was shortened; customer requests partial refund for unused hours.',
        status: 'OPEN',
      },
    });
    console.log('✅ Sample dispute created');
  }

  // ─── System Config ───────────────────────────────────────────
  await prisma.systemConfig.createMany({
    data: [
      { key: 'platform_commission', value: '12', type: 'number' },
      { key: 'gst_percent', value: '18', type: 'number' },
      { key: 'advance_payment_percent', value: '30', type: 'number' },
      { key: 'platform_name', value: 'Evanto', type: 'string' },
      { key: 'support_email', value: 'support@evanto.co.in', type: 'string' },
      { key: 'support_phone', value: '+91 1800-123-4567', type: 'string' },
    ],
  });

  // ─── SaaS foundation (Phase 1) ───────────────────────────────
  await seedSaas(prisma);

  console.log('\n🎉 Seed completed successfully!');
  console.log('\n📋 Demo Accounts:');
  console.log('  Admin:    admin@evanto.co.in / Password@123');
  console.log('  Sales:    sales1@evanto.co.in / Password@123');
  console.log('  Lead Exec: lead1@evanto.co.in / Password@123');
  console.log('  Owner:    owner1@evanto.co.in / Password@123');
  console.log('  Customer: customer1@example.com / Password@123');
  console.log('  Vendor:   vendor1@evanto.co.in / Password@123');
}

main()
  .catch((e) => {
    console.error('❌ Seed failed:', e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
