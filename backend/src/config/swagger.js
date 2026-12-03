import swaggerJsdoc from "swagger-jsdoc";
import { env } from "./env.js";

const swaggerOptions = {
  definition: {
    openapi: "3.0.0",
    info: {
      title: "PassItOn API",
      version: "1.0.0",
      description:
        "API documentation for PassItOn backend — local peer-to-peer marketplace for buying, selling, renting, exchanging, and giving away items.",
    },
    servers: [
      {
        url: env.APP_BASE_URL,
        description: `${env.NODE_ENV} server`,
      },
    ],
    components: {
      securitySchemes: {
        cookieAuth: {
          type: "apiKey",
          in: "cookie",
          name: env.COOKIE_NAME,
          description:
            "HTTP-only session cookie set by /api/v1/auth/login, /api/v1/auth/register, or /api/v1/auth/verify-otp.",
        },
        bearerAuth: {
          type: "http",
          scheme: "bearer",
          bearerFormat: "JWT",
        },
      },
    },
  },
  apis: [
    "./src/app.js",
    "./src/modules/auth/auth.routes.js",
    "./src/modules/users/users.routes.js",
    "./src/modules/categories/categories.routes.js",
    "./src/modules/listings/listings.routes.js",
    "./src/modules/transactions/transactions.routes.js",
    "./src/modules/notifications/notifications.routes.js",
    "./src/modules/moderation/moderation.routes.js",
    "./src/modules/admin/admin.routes.js",
  ],
};

export const createSwaggerSpecs = () => swaggerJsdoc(swaggerOptions);
