import { prisma } from "../../config/db.js";

const accountSelect = {
  id: true,
  name: true,
  email: true,
  role: true,
};

export const authRepository = {
  findUserByEmail(email) {
    return prisma.user.findUnique({
      where: { email },
      select: {
        ...accountSelect,
        password: true,
      },
    });
  },

  findAccountByIdAndRole(id, role) {
    return prisma.user.findFirst({
      where: {
        id,
        role,
      },
      select: accountSelect,
    });
  },

  createPublicUser(data) {
    return prisma.user.create({
      data,
      select: accountSelect,
    });
  },

  findUserByEmailExcludingId(email, id) {
    return prisma.user.findFirst({
      where: {
        email,
        id: { not: id },
      },
      select: { id: true },
    });
  },
};
