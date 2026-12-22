/** Claims Authentik returns for the logged-in user. */
export interface User {
  sub?: string;
  name?: string;
  given_name?: string;
  family_name?: string;
  email?: string;
  email_verified?: boolean;
  picture?: string;
  groups?: string[];
}
