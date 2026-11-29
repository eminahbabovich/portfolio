import { profile } from "./profile";

export const links = {
  github: `https://github.com/${profile.githubUser}`,
  linkedin: "https://www.linkedin.com/in/emin-ahbabovic/" as string | null,
  email: `mailto:${profile.email}`,
} as const;
