import jwt from "jsonwebtoken";
import { env } from "../config/env.js";

export const generateToken = ({ id, email, role }) => {
  const token = jwt.sign({ email, role }, env.JWT_SECRET, {
    subject: id,
    expiresIn: env.JWT_EXPIRES_IN,
    algorithm: "HS256",
  });

  return token;
};
