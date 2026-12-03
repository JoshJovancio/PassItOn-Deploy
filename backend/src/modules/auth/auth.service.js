import { authRepository } from "./auth.repository.js";
import { comparePassword } from "../../utils/comparePassword.js";
import { generateToken } from "../../utils/generateToken.js";
import { hashPassword } from "../../utils/hashPassword.js";
import { AppError } from "../../utils/AppError.js";

const toSafeAccount = (account) => ({
  id: account.id,
  name: account.name,
  email: account.email,
  role: account.role,
});

const authenticateCredentials = async ({
  email,
  password,
  allowedRoles,
  invalidMessage,
}) => {
  const account = await authRepository.findUserByEmail(email);

  if (!account || !allowedRoles.includes(account.role)) {
    throw new AppError(invalidMessage, 401);
  }

  const passwordMatches = await comparePassword(password, account.password);

  if (!passwordMatches) {
    throw new AppError(invalidMessage, 401);
  }

  return {
    token: generateToken(account),
    user: toSafeAccount(account),
  };
};

export const authService = {
  async register({ name, email, password }) {
    const existingUser = await authRepository.findUserByEmail(email);

    if (existingUser) {
      throw new AppError("Email is already registered", 409, {
        email: "Use a different email address",
      });
    }

    const passwordHash = await hashPassword(password);

    const user = await authRepository.createPublicUser({
      name,
      email,
      password: passwordHash,
      role: "User",
    });

    return {
      token: generateToken(user),
      user: toSafeAccount(user),
    };
  },

  login(credentials) {
    return authenticateCredentials({
      ...credentials,
      allowedRoles: ["User","Administrator", "Moderator"],
      invalidMessage: "Invalid email or password",
    });
  },

  administratorLogin(credentials) {
    return authenticateCredentials({
      ...credentials,
      allowedRoles: ["Administrator"],
      invalidMessage: "Invalid admin credentials",
    });
  },

  moderatorLogin(credentials) {
    return authenticateCredentials({
      ...credentials,
      allowedRoles: ["Moderator"],
      invalidMessage: "Invalid manager credentials",
    });
  },

  getProfile(account) {
    return toSafeAccount(account, account.role);
  },
};
