import { prisma, disconnectDB } from "../src/config/db.js";
import { hashPassword } from "../src/utils/hashPassword.js";

const DEFAULT_CATEGORIES = [
  { name: "Electronics", slug: "electronics" },
  { name: "Books & Stationery", slug: "books-stationery" },
  { name: "Furniture & Home", slug: "furniture-home" },
  { name: "Clothing & Accessories", slug: "clothing-accessories" },
  { name: "Sports & Outdoors", slug: "sports-outdoors" },
  { name: "Tools & Hardware", slug: "tools-hardware" },
  { name: "Kitchen & Appliances", slug: "kitchen-appliances" },
  { name: "Hobby & Games", slug: "hobby-games" },
  { name: "Other", slug: "other" },
];

const DEMO_USERS = [
  {
    fullName: "PassItOn Administrator",
    email: "admin@gmail.com",
    phoneNumber: "+628110000001",
    password: "Password123",
    role: "ADMIN",
    areaName: "Yogyakarta",
    latitude: -7.7956,
    longitude: 110.3695,
    searchRadiusKm: 10,
  },
  {
    fullName: "PassItOn Operator",
    email: "operator@gmail.com",
    phoneNumber: "+628110000002",
    password: "Password123",
    role: "OPERATOR",
    areaName: "Sleman, Yogyakarta",
    latitude: -7.7695,
    longitude: 110.3776,
    searchRadiusKm: 10,
  },
  {
    fullName: "PassItOn Member",
    email: "member@gmail.com",
    phoneNumber: "+628110000003",
    password: "Password123",
    role: "MEMBER",
    areaName: "Bulaksumur, Yogyakarta",
    latitude: -7.7713,
    longitude: 110.3775,
    searchRadiusKm: 10,
  },
  {
    fullName: "Maya Putri",
    email: "maya@passiton.local",
    phoneNumber: "+628120000011",
    password: "Password123",
    role: "MEMBER",
    areaName: "Kotabaru, Yogyakarta",
    latitude: -7.7867,
    longitude: 110.3748,
    searchRadiusKm: 8,
  },
  {
    fullName: "Raka Wijaya",
    email: "raka@passiton.local",
    phoneNumber: "+628120000012",
    password: "Password123",
    role: "MEMBER",
    areaName: "Sagan, Yogyakarta",
    latitude: -7.7812,
    longitude: 110.3792,
    searchRadiusKm: 8,
  },
  {
    fullName: "Nadia Santoso",
    email: "nadia@passiton.local",
    phoneNumber: "+628120000013",
    password: "Password123",
    role: "MEMBER",
    areaName: "Pogung, Sleman",
    latitude: -7.7624,
    longitude: 110.3712,
    searchRadiusKm: 8,
  },
];

// Deterministic UUIDs for idempotent re-seeding
const IDS = {
  listings: {
    armchair: "11111111-1111-4111-8111-111111111101",
    filmCamera: "11111111-1111-4111-8111-111111111102",
    plantPack: "11111111-1111-4111-8111-111111111103",
    canvasTote: "11111111-1111-4111-8111-111111111104",
    oakTable: "11111111-1111-4111-8111-111111111105",
    picnicBlanket: "11111111-1111-4111-8111-111111111106",
    coffeeGrinder: "11111111-1111-4111-8111-111111111107",
    designBooks: "11111111-1111-4111-8111-111111111108",
    deskLamp: "11111111-1111-4111-8111-111111111109",
    boardGame: "11111111-1111-4111-8111-111111111110",
  },
  transactions: {
    incomingRequested: "22222222-2222-4222-8222-222222222201",
    outgoingAccepted: "22222222-2222-4222-8222-222222222202",
    outgoingInMeeting: "22222222-2222-4222-8222-222222222203",
    historyCompleted: "22222222-2222-4222-8222-222222222204",
  },
  reports: {
    pendingReport: "33333333-3333-4333-8333-333333333301",
    resolvedReport: "33333333-3333-4333-8333-333333333302",
  },
};

async function seedDemo() {
  // 1. Categories
  const categoryMap = new Map();
  for (const category of DEFAULT_CATEGORIES) {
    const saved = await prisma.category.upsert({
      where: { slug: category.slug },
      update: { name: category.name, isActive: true },
      create: { name: category.name, slug: category.slug, isActive: true },
    });
    categoryMap.set(category.slug, saved.id);
  }

  // 2. Users
  const userMap = new Map();
  for (const user of DEMO_USERS) {
    const passwordHash = await hashPassword(user.password);
    const saved = await prisma.user.upsert({
      where: { email: user.email },
      update: {
        isVerified: true,
        status: "ACTIVE",
        areaName: user.areaName,
        latitude: user.latitude,
        longitude: user.longitude,
        searchRadiusKm: user.searchRadiusKm,
      },
      create: {
        fullName: user.fullName,
        email: user.email,
        phoneNumber: user.phoneNumber,
        passwordHash,
        role: user.role,
        status: "ACTIVE",
        isVerified: true,
        areaName: user.areaName,
        latitude: user.latitude,
        longitude: user.longitude,
        searchRadiusKm: user.searchRadiusKm,
      },
    });
    userMap.set(user.email, saved);
  }

  const member = userMap.get("member@gmail.com");
  const operator = userMap.get("operator@gmail.com");
  const maya = userMap.get("maya@passiton.local");
  const raka = userMap.get("raka@passiton.local");
  const nadia = userMap.get("nadia@passiton.local");

  // 3. Listings (10 realistic Yogyakarta listings covering SALE, RENT, EXCHANGE, FREE)
  const demoListings = [
    {
      id: IDS.listings.armchair,
      ownerId: maya.id,
      categoryId: categoryMap.get("furniture-home"),
      title: "Sunny yellow reading armchair",
      description:
        "A cheerful mid-century armchair looking for a new home. Comfy, sturdy wooden legs, and great for a cosy reading corner. Lightly used and freshly steamed.",
      condition: "LIKE_NEW",
      transactionType: "SALE",
      status: "ACTIVE",
      price: 350000,
      pricePerDay: null,
      maxRentalDays: null,
      desiredExchangeInfo: null,
      latitude: -7.7867,
      longitude: 110.3748,
      areaName: "Kotabaru",
      imageUrl:
        "https://images.unsplash.com/photo-1567538096630-e0c55bd6374c?auto=format&fit=crop&w=900&q=85",
    },
    {
      id: IDS.listings.filmCamera,
      ownerId: raka.id,
      categoryId: categoryMap.get("electronics"),
      title: "35mm vintage film camera",
      description:
        "Reliable 35mm film camera for weekend adventures around Jogja. Includes strap and lens cap; happy to walk you through loading film when we meet.",
      condition: "LIKE_NEW",
      transactionType: "RENT",
      status: "RESERVED",
      price: null,
      pricePerDay: 50000,
      maxRentalDays: 7,
      desiredExchangeInfo: null,
      latitude: -7.7812,
      longitude: 110.3792,
      areaName: "Sagan",
      imageUrl:
        "https://images.unsplash.com/photo-1516035069371-29a1b244cc32?auto=format&fit=crop&w=900&q=85",
    },
    {
      id: IDS.listings.plantPack,
      ownerId: nadia.id,
      categoryId: categoryMap.get("furniture-home"),
      title: "Indoor plant starter trio",
      description:
        "Three healthy potted plants (pothos, snake plant, and peperomia). Would love to exchange for a paperback design book or another easy-care cutting.",
      condition: "NEW",
      transactionType: "EXCHANGE",
      status: "RESERVED",
      price: null,
      pricePerDay: null,
      maxRentalDays: null,
      desiredExchangeInfo: "Design books, board games, or small desk organisers",
      latitude: -7.7624,
      longitude: 110.3712,
      areaName: "Pogung",
      imageUrl:
        "https://images.unsplash.com/photo-1485955900006-10f4d324d411?auto=format&fit=crop&w=900&q=85",
    },
    {
      id: IDS.listings.canvasTote,
      ownerId: maya.id,
      categoryId: categoryMap.get("clothing-accessories"),
      title: "Heavyweight everyday canvas tote",
      description:
        "Sturdy cream canvas tote bag with inner pocket. Easily fits a 14-inch laptop, notebook, and water bottle for campus or errands.",
      condition: "LIKE_NEW",
      transactionType: "SALE",
      status: "ACTIVE",
      price: 45000,
      pricePerDay: null,
      maxRentalDays: null,
      desiredExchangeInfo: null,
      latitude: -7.784,
      longitude: 110.372,
      areaName: "Demangan",
      imageUrl:
        "https://images.unsplash.com/photo-1590874103328-eac38a683ce7?auto=format&fit=crop&w=900&q=85",
    },
    {
      id: IDS.listings.oakTable,
      ownerId: member.id,
      categoryId: categoryMap.get("furniture-home"),
      title: "Minimalist oak bedside table",
      description:
        "Compact wooden side table that fits neatly next to a bed or study desk. Clean finish with one small surface mark underneath.",
      condition: "USED_FAIR",
      transactionType: "SALE",
      status: "ACTIVE",
      price: 180000,
      pricePerDay: null,
      maxRentalDays: null,
      desiredExchangeInfo: null,
      latitude: -7.7713,
      longitude: 110.3775,
      areaName: "Bulaksumur",
      imageUrl:
        "https://images.unsplash.com/photo-1499933374294-4584851497cc?auto=format&fit=crop&w=900&q=85",
    },
    {
      id: IDS.listings.picnicBlanket,
      ownerId: nadia.id,
      categoryId: categoryMap.get("sports-outdoors"),
      title: "Waterproof picnic blanket for two",
      description:
        "Foldable outdoor blanket with carry handle. Ideal for a sunset hangout at Alun-Alun, Kaliurang, or a weekend park picnic.",
      condition: "LIKE_NEW",
      transactionType: "RENT",
      status: "ACTIVE",
      price: null,
      pricePerDay: 20000,
      maxRentalDays: 5,
      desiredExchangeInfo: null,
      latitude: -7.7645,
      longitude: 110.382,
      areaName: "Jakal KM 5",
      imageUrl:
        "https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?auto=format&fit=crop&w=900&q=85",
    },
    {
      id: IDS.listings.coffeeGrinder,
      ownerId: raka.id,
      categoryId: categoryMap.get("kitchen-appliances"),
      title: "Manual stainless burr coffee grinder",
      description:
        "Compact hand grinder with adjustable grind clicks for V60, AeroPress, or French press. Looking to swap for a ceramic pour-over dripper or tea set.",
      condition: "LIKE_NEW",
      transactionType: "EXCHANGE",
      status: "ACTIVE",
      price: null,
      pricePerDay: null,
      maxRentalDays: null,
      desiredExchangeInfo: "V60 ceramic dripper, kettle, or specialty coffee beans",
      latitude: -7.779,
      longitude: 110.384,
      areaName: "Baciro",
      imageUrl:
        "https://images.unsplash.com/photo-1514432324607-a09d9b4aefdd?auto=format&fit=crop&w=900&q=85",
    },
    {
      id: IDS.listings.designBooks,
      ownerId: maya.id,
      categoryId: categoryMap.get("books-stationery"),
      title: "Bundle of 3 UI & typography books",
      description:
        "Passing on three gently read design & typography paperbacks to a student or fellow designer. Free to a good home—just pick up near Kotabaru!",
      condition: "USED_FAIR",
      transactionType: "FREE",
      status: "ACTIVE",
      price: null,
      pricePerDay: null,
      maxRentalDays: null,
      desiredExchangeInfo: null,
      latitude: -7.7875,
      longitude: 110.376,
      areaName: "Kotabaru",
      imageUrl:
        "https://images.unsplash.com/photo-1512820790803-83ca734da794?auto=format&fit=crop&w=900&q=85",
    },
    {
      id: IDS.listings.deskLamp,
      ownerId: member.id,
      categoryId: categoryMap.get("electronics"),
      title: "Warm LED study desk lamp",
      description:
        "Adjustable matte desk lamp with warm reading bulb included. Works great for late-night studying or crafting.",
      condition: "LIKE_NEW",
      transactionType: "SALE",
      status: "ACTIVE",
      price: 95000,
      pricePerDay: null,
      maxRentalDays: null,
      desiredExchangeInfo: null,
      latitude: -7.772,
      longitude: 110.378,
      areaName: "Bulaksumur",
      imageUrl:
        "https://images.unsplash.com/photo-1507473885765-e6ed057f782c?auto=format&fit=crop&w=900&q=85",
    },
    {
      id: IDS.listings.boardGame,
      ownerId: member.id,
      categoryId: categoryMap.get("hobby-games"),
      title: "Catan strategy board game (complete)",
      description:
        "Complete wooden-piece edition with all cards and rulebook intact. Ready for another game night group!",
      condition: "LIKE_NEW",
      transactionType: "EXCHANGE",
      status: "ACTIVE",
      price: null,
      pricePerDay: null,
      maxRentalDays: null,
      desiredExchangeInfo: "Another cooperative board game or puzzle",
      latitude: -7.7705,
      longitude: 110.3765,
      areaName: "Bulaksumur",
      imageUrl:
        "https://images.unsplash.com/photo-1610890716171-6b1bb98ffd09?auto=format&fit=crop&w=900&q=85",
    },
  ];

  for (const item of demoListings) {
    const { imageUrl, ...listingData } = item;
    await prisma.listing.upsert({
      where: { id: item.id },
      update: {
        title: listingData.title,
        description: listingData.description,
        status: listingData.status,
      },
      create: listingData,
    });

    const existingImages = await prisma.listingImage.count({
      where: { listingId: item.id },
    });
    if (existingImages === 0) {
      await prisma.listingImage.create({
        data: {
          listingId: item.id,
          imageUrl,
          displayOrder: 0,
        },
      });
    }
  }

  // 4. Transactions across every lifecycle stage for Member demo
  const now = new Date();
  const twoHoursAgo = new Date(now.getTime() - 2 * 60 * 60 * 1000);
  const twoDaysAgo = new Date(now.getTime() - 48 * 60 * 60 * 1000);
  const tomorrow = new Date(now.getTime() + 24 * 60 * 60 * 1000);
  const inThreeDays = new Date(now.getTime() + 72 * 60 * 60 * 1000);

  // 4a. Incoming REQUESTED on member's oak table (ready to test Accept/Decline)
  await prisma.transaction.upsert({
    where: { id: IDS.transactions.incomingRequested },
    update: {},
    create: {
      id: IDS.transactions.incomingRequested,
      listingId: IDS.listings.oakTable,
      ownerId: member.id,
      requesterId: maya.id,
      transactionType: "SALE",
      status: "REQUESTED",
      cashAgreementNote:
        "Hi! I can pay Rp 180.000 cash upon meetup near Wisdom Park this afternoon.",
      auditLogs: {
        create: [
          {
            triggeringUserId: maya.id,
            previousStatus: null,
            newStatus: "REQUESTED",
            note: "Initial purchase request submitted",
          },
        ],
      },
    },
  });

  // 4b. Outgoing ACCEPTED on Raka's film camera (Transaction Room OPEN + starter chat)
  await prisma.transaction.upsert({
    where: { id: IDS.transactions.outgoingAccepted },
    update: {},
    create: {
      id: IDS.transactions.outgoingAccepted,
      listingId: IDS.listings.filmCamera,
      ownerId: raka.id,
      requesterId: member.id,
      transactionType: "RENT",
      status: "ACCEPTED",
      proposedRentalDays: 2,
      rentalStartDate: tomorrow,
      rentalEndDate: inThreeDays,
      cashAgreementNote: "Would love to borrow this for a weekend photo walk!",
      auditLogs: {
        create: [
          {
            triggeringUserId: member.id,
            previousStatus: null,
            newStatus: "REQUESTED",
            note: "Requested 2-day rental",
          },
          {
            triggeringUserId: raka.id,
            previousStatus: "REQUESTED",
            newStatus: "ACCEPTED",
            note: "Accepted rental request and opened Transaction Room",
          },
        ],
      },
      messages: {
        create: [
          {
            senderId: raka.id,
            content:
              "Hey! Accepted your rental request for the 35mm camera. Where works best to meet in Sagan?",
            deliveryStatus: "DELIVERED",
          },
          {
            senderId: member.id,
            content:
              "Thanks Raka! How about the coffee shop courtyard near Sagan intersection tomorrow at 4 PM?",
            deliveryStatus: "READ",
          },
          {
            senderId: raka.id,
            content:
              "Sounds great! Go ahead and propose & lock the meeting schedule on the right panel whenever you're ready.",
            deliveryStatus: "SENT",
          },
        ],
      },
    },
  });

  // 4c. Outgoing IN_MEETING (meeting time already passed -> ready to test Confirm Complete!)
  await prisma.transaction.upsert({
    where: { id: IDS.transactions.outgoingInMeeting },
    update: {},
    create: {
      id: IDS.transactions.outgoingInMeeting,
      listingId: IDS.listings.plantPack,
      ownerId: nadia.id,
      requesterId: member.id,
      offeredListingId: IDS.listings.boardGame,
      transactionType: "EXCHANGE",
      status: "IN_MEETING",
      meetingLocation: "UGM Central Library Main Lobby",
      meetingScheduledAt: twoHoursAgo,
      meetingLocked: true,
      auditLogs: {
        create: [
          {
            triggeringUserId: member.id,
            previousStatus: null,
            newStatus: "REQUESTED",
            note: "Proposed swap with Catan board game",
          },
          {
            triggeringUserId: nadia.id,
            previousStatus: "REQUESTED",
            newStatus: "ACCEPTED",
            note: "Swap accepted",
          },
          {
            triggeringUserId: nadia.id,
            previousStatus: "ACCEPTED",
            newStatus: "IN_MEETING",
            note: "Locked meeting at UGM Central Library Main Lobby",
          },
        ],
      },
      messages: {
        create: [
          {
            senderId: nadia.id,
            content:
              "Lovely meeting you! Thanks for the board game—enjoy the little plants! Feel free to hit Confirm Handoff Complete.",
            deliveryStatus: "DELIVERED",
          },
        ],
      },
    },
  });

  // 4d. Completed history transaction (read-only room + full audit log)
  await prisma.transaction.upsert({
    where: { id: IDS.transactions.historyCompleted },
    update: {},
    create: {
      id: IDS.transactions.historyCompleted,
      listingId: IDS.listings.deskLamp,
      ownerId: member.id,
      requesterId: raka.id,
      transactionType: "SALE",
      status: "COMPLETED",
      cashAgreementNote: "Cash on meetup, thanks!",
      meetingLocation: "GSP Plaza, Bulaksumur",
      meetingScheduledAt: twoDaysAgo,
      meetingLocked: true,
      ownerConfirmedAt: twoDaysAgo,
      requesterConfirmedAt: twoDaysAgo,
      roomClosedAt: twoDaysAgo,
      auditLogs: {
        create: [
          {
            triggeringUserId: raka.id,
            previousStatus: null,
            newStatus: "REQUESTED",
            note: "Purchase request submitted",
          },
          {
            triggeringUserId: member.id,
            previousStatus: "REQUESTED",
            newStatus: "ACCEPTED",
            note: "Request accepted",
          },
          {
            triggeringUserId: member.id,
            previousStatus: "ACCEPTED",
            newStatus: "IN_MEETING",
            note: "Meeting locked at GSP Plaza, Bulaksumur",
          },
          {
            triggeringUserId: raka.id,
            previousStatus: "IN_MEETING",
            newStatus: "COMPLETED",
            note: "Both parties confirmed handoff completion",
          },
        ],
      },
    },
  });

  // 5. Notifications for member@gmail.com
  const existingNotifications = await prisma.notification.count({
    where: { userId: member.id },
  });
  if (existingNotifications === 0) {
    await prisma.notification.createMany({
      data: [
        {
          userId: member.id,
          type: "NEW_REQUEST",
          title: "New request on your Minimalist oak bedside table",
          body: "Maya Putri wants to buy your item for Rp 180.000.",
          relatedTransactionId: IDS.transactions.incomingRequested,
          isRead: false,
        },
        {
          userId: member.id,
          type: "REQUEST_ACCEPTED",
          title: "Raka accepted your rental request!",
          body: "Your private Transaction Room for 35mm vintage film camera is now open.",
          relatedTransactionId: IDS.transactions.outgoingAccepted,
          isRead: false,
        },
        {
          userId: member.id,
          type: "NEW_MESSAGE",
          title: "New message from Nadia Santoso",
          body: "Lovely meeting you! Feel free to hit Confirm Handoff Complete.",
          relatedTransactionId: IDS.transactions.outgoingInMeeting,
          isRead: false,
        },
      ],
    });
  }

  // 6. Sample Incident Reports for Operator / Admin Moderation Desk
  await prisma.report.upsert({
    where: { id: IDS.reports.pendingReport },
    update: {},
    create: {
      id: IDS.reports.pendingReport,
      reporterId: maya.id,
      reportedListingId: IDS.listings.coffeeGrinder,
      reportedUserId: raka.id,
      category: "SUSPECTED_FRAUD",
      explanation:
        "Demo moderation report: Listing description mentions accessories that are not clearly visible in the photo. Operator can inspect and dismiss or take action.",
      status: "PENDING",
    },
  });

  await prisma.report.upsert({
    where: { id: IDS.reports.resolvedReport },
    update: {},
    create: {
      id: IDS.reports.resolvedReport,
      reporterId: nadia.id,
      reportedListingId: IDS.listings.canvasTote,
      reportedUserId: maya.id,
      category: "PROHIBITED_ITEM",
      explanation:
        "Demo resolved report: Automated review check confirmed this item complies with neighbourhood marketplace guidelines.",
      status: "DISMISSED",
      resolvedById: operator.id,
      resolutionAction: "DISMISS",
      resolutionNote: "Verified listing photo and description comply with guidelines.",
      resolvedAt: twoHoursAgo,
    },
  });

  console.log("PassItOn demo dataset seeded successfully!");
  console.log("- Categories:", DEFAULT_CATEGORIES.length);
  console.log("- Users:", DEMO_USERS.length, "(all password: Password123)");
  console.log("- Listings:", demoListings.length);
  console.log("- Transactions: 4 (REQUESTED, ACCEPTED, IN_MEETING, COMPLETED)");
  console.log("- Reports: 2 (1 PENDING, 1 DISMISSED)");
}

seedDemo()
  .catch((error) => {
    console.error("Demo seed failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await disconnectDB();
  });
