import { prisma, disconnectDB } from "../src/config/db.js";
import { env } from "../src/config/env.js";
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

  const passwordHash = await hashPassword(env.ADMIN_SEED_PASSWORD);

  await prisma.user.upsert({
    where: { email: env.ADMIN_SEED_EMAIL },
    update: {},
    create: {
      fullName: "PassItOn Administrator",
      email: env.ADMIN_SEED_EMAIL,
      phoneNumber: "+628000000000",
      passwordHash,
      role: "ADMIN",
      status: "ACTIVE",
      isVerified: true,
      areaName: "Yogyakarta",
      searchRadiusKm: 10,
    },
  });

  console.log(
    `Seeded ${DEFAULT_CATEGORIES.length} categories and admin account (${env.ADMIN_SEED_EMAIL})`,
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
