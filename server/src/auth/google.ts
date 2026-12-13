import { OAuth2Client } from 'google-auth-library';

export interface GoogleIdentity {
  sub: string;
  email: string;
  emailVerified: boolean;
  name?: string;
}

/** Verifies a Google ID token; throws when invalid. Injected so tests can mock it. */
export type GoogleVerifier = (idToken: string, clientIds: string[]) => Promise<GoogleIdentity>;

export const verifyGoogleIdToken: GoogleVerifier = async (idToken, clientIds) => {
  if (clientIds.length === 0) throw new Error('GOOGLE_CLIENT_IDS is not set');
  const ticket = await new OAuth2Client().verifyIdToken({ idToken, audience: clientIds });
  const p = ticket.getPayload();
  if (!p?.sub || !p.email) throw new Error('token has no subject or email');
  return { sub: p.sub, email: p.email, emailVerified: p.email_verified === true, name: p.name };
};
