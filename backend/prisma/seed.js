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

const SEED_USERS = [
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
    searchRadiusKm: 5,
  },
];

async function seed() {
  for (const category of DEFAULT_CATEGORIES) {
    await prisma.category.upsert({
      where: { slug: category.slug },
      update: { name: category.name, isActive: true },
      create: {
        name: category.name,
        slug: category.slug,
        isActive: true,
      },
    });
  }

  for (const user of SEED_USERS) {
    const passwordHash = await hashPassword(user.password);

    await prisma.user.upsert({
      where: { email: user.email },
      update: {},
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
  }

  console.log(
    `Seeded ${DEFAULT_CATEGORIES.length} categories and ${SEED_USERS.length} users (ADMIN, OPERATOR, MEMBER).`,
  );
}

seed()
  .catch((error) => {
    console.error("Seed failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await disconnectDB();
  });
