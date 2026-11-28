import swaggerJsdoc from "swagger-jsdoc";
import { env } from "./env.js";

const options: swaggerJsdoc.Options = {
  definition: {
    openapi: "3.0.0",
    info: {
      title: "Multi-Tenant SaaS API",
      version: "1.0.0",
      description:
        "Comprehensive API documentation for Multi-Tenant SaaS platform featuring dynamic DB isolation, RBAC, and feature-gated tenant tiers.",
    },
    servers: [
      {
        url: `http://localhost:${env.PORT}`,
        description: "Local development server",
      },
      {
        url: "/",
        description: "Current environment",
      },
    ],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: "http",
          scheme: "bearer",
          bearerFormat: "JWT",
          description: "Provide your Bearer token in the format: Bearer <token>",
        },
      },
    },
  },
  apis: [
    "./src/modules/**/*.router.ts",
    "./src/app.ts",
    "./dist/src/modules/**/*.router.js",
    "./dist/src/app.js",
    "./dist/modules/**/*.router.js",
    "./dist/app.js",
  ],
};

export const swaggerSpec = swaggerJsdoc(options);
