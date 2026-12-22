import { OAuth2Client } from 'google-auth-library';
import { env } from '../config/env.js';
import { AppError } from '../middleware/errorHandler.js';

export interface VerifiedGoogleProfile {
  sub: string;
  email: string;
  emailVerified: boolean;
  name: string;
  picture: string | null;
}

const oauthClient = new OAuth2Client();

export const googleTokenVerifier = {
  async verify(idToken: string): Promise<VerifiedGoogleProfile> {
    if (!env.googleClientId) {
      throw new AppError(503, 'Google Sign-In is not configured on the server');
    }

    try {
      const ticket = await oauthClient.verifyIdToken({
        idToken,
        audience: env.googleClientId,
      });
      const payload = ticket.getPayload();

      if (!payload?.sub || !payload.email) {
        throw new AppError(401, 'Invalid Google credential payload');
      }

      return {
        sub: payload.sub,
        email: payload.email.toLowerCase(),
        emailVerified: Boolean(payload.email_verified),
        name: payload.name?.trim() || payload.email.split('@')[0] || 'Student',
        picture: payload.picture || null,
      };
    } catch (err) {
      if (err instanceof AppError) throw err;
      throw new AppError(401, 'Google sign-in verification failed');
    }
  },
};
