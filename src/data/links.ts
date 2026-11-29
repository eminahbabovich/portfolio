import { profile } from "./profile";

export const links = {
  github: `https://github.com/${profile.githubUser}`,
  // TODO(emin): LinkedIn profile URL.
  linkedin: null as string | null,
  email: `mailto:${profile.email}`,
} as const;
