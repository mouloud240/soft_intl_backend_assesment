import { randomUUID } from "node:crypto";
import jwt from "jsonwebtoken";
import { controlPrisma } from "../../lib/control-prisma.js";
import { hashPassword, comparePassword } from "../../utils/password.js";
import {
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
  getRefreshTokenExpiry,
  type UserRole,
  type RefreshTokenPayload,
} from "../../utils/jwt.js";
import { ApiError } from "../../utils/api-error.js";
import type {
  RegisterInput,
  LoginInput,
} from "./auth.schema.js";

function sanitizeUser(user: {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: string;
  tenantId: string | null;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}) {
  return {
    id: user.id,
    email: user.email,
    firstName: user.firstName,
    lastName: user.lastName,
    role: user.role,
    tenantId: user.tenantId,
    isActive: user.isActive,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

export class AuthService {
  async register(input: RegisterInput) {
    const existing = await controlPrisma.user.findUnique({
      where: { email: input.email },
    });

    if (existing) {
      throw ApiError.conflict("User with this email already exists");
    }

    const passwordHash = await hashPassword(input.password);

    const user = await controlPrisma.user.create({
      data: {
        email: input.email,
        passwordHash,
        firstName: input.firstName,
        lastName: input.lastName,
        role: "TENANT_USER",
        tenantId: null,
        isActive: true,
      },
    });

    return sanitizeUser(user);
  }

  async login(input: LoginInput) {
    const user = await controlPrisma.user.findUnique({
      where: { email: input.email },
    });

    if (!user) {
      throw ApiError.unauthorized("Invalid email or password");
    }

    const isValid = await comparePassword(input.password, user.passwordHash);
    if (!isValid) {
      throw ApiError.unauthorized("Invalid email or password");
    }

    if (!user.isActive) {
      throw ApiError.forbidden("Account is inactive");
    }

    const jti = randomUUID();
    const accessToken = signAccessToken({
      id: user.id,
      role: user.role as UserRole,
      tenantId: user.tenantId,
    });
    const refreshToken = signRefreshToken({
      jti,
      userId: user.id,
    });

    const expiresAt = getRefreshTokenExpiry();

    await controlPrisma.refreshToken.create({
      data: {
        id: jti,
        userId: user.id,
        expiresAt,
      },
    });

    const me = await this.getMe(user.id);

    return {
      user: me.user,
      tenant: me.tenant,
      plan: me.plan,
      enabledFeatures: me.enabledFeatures,
      accessToken,
      refreshToken,
    };
  }

  async refreshToken(refreshTokenStr: string) {
    const payload = verifyRefreshToken(refreshTokenStr);

    const storedToken = await controlPrisma.refreshToken.findUnique({
      where: { id: payload.jti },
      include: { user: true },
    });

    if (!storedToken || storedToken.revoked || storedToken.expiresAt < new Date()) {
      throw ApiError.unauthorized("Invalid or expired refresh token");
    }

    if (!storedToken.user || !storedToken.user.isActive) {
      throw ApiError.forbidden("Account is inactive");
    }

    const newJti = randomUUID();
    const newExpiresAt = getRefreshTokenExpiry();

    await controlPrisma.$transaction([
      controlPrisma.refreshToken.update({
        where: { id: payload.jti },
        data: { revoked: true },
      }),
      controlPrisma.refreshToken.create({
        data: {
          id: newJti,
          userId: storedToken.user.id,
          expiresAt: newExpiresAt,
        },
      }),
    ]);

    const newAccessToken = signAccessToken({
      id: storedToken.user.id,
      role: storedToken.user.role as UserRole,
      tenantId: storedToken.user.tenantId,
    });

    const newRefreshToken = signRefreshToken({
      jti: newJti,
      userId: storedToken.user.id,
    });

    return {
      accessToken: newAccessToken,
      refreshToken: newRefreshToken,
    };
  }

  async logout(refreshTokenStr: string) {
    let jti: string | null = null;
    try {
      const payload = verifyRefreshToken(refreshTokenStr);
      jti = payload.jti;
    } catch (_err) {
      const decoded = jwt.decode(refreshTokenStr) as RefreshTokenPayload | null;
      if (decoded?.jti) {
        jti = decoded.jti;
      }
    }

    if (jti) {
      await controlPrisma.refreshToken.updateMany({
        where: { id: jti, revoked: false },
        data: { revoked: true },
      });
    }

    return { message: "Logged out successfully" };
  }

  async getMe(userId: string) {
    const user = await controlPrisma.user.findUnique({
      where: { id: userId },
      include: {
        tenant: {
          include: {
            plan: {
              include: {
                features: {
                  include: {
                    feature: true,
                  },
                },
              },
            },
          },
        },
      },
    });

    if (!user) {
      throw ApiError.notFound("User not found");
    }

    if (!user.isActive) {
      throw ApiError.forbidden("Account is inactive");
    }

    if (!user.tenant) {
      return {
        user: sanitizeUser(user),
        tenant: null,
        plan: null,
        enabledFeatures: [],
      };
    }

    const enabledFeatures = user.tenant.plan?.features
      ? user.tenant.plan.features.filter((f) => f.enabled).map((f) => f.feature.key)
      : [];

    return {
      user: sanitizeUser(user),
      tenant: {
        id: user.tenant.id,
        name: user.tenant.name,
        slug: user.tenant.slug,
        isActive: user.tenant.isActive,
      },
      plan: user.tenant.plan
        ? {
            id: user.tenant.plan.id,
            name: user.tenant.plan.name,
            description: user.tenant.plan.description,
            price: user.tenant.plan.price,
          }
        : null,
      enabledFeatures,
    };
  }
}

export const authService = new AuthService();
