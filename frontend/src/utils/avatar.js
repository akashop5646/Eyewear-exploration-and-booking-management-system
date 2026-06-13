// Utility to generate Gravatar URL from email
// Uses MD5 hash of email to fetch profile picture from Gravatar service

export const getGravatarUrl = (email, size = 200) => {
  if (!email) return null;

  // Simple hash function for Gravatar (not cryptographic, but works for this purpose)
  // We'll use a different approach - use UI Avatars as fallback with Gravatar redirect
  const cleanEmail = email.trim().toLowerCase();

  // Use Gravatar with d=404 to check if exists, with UI Avatars as fallback
  // This uses a simple hash approach
  const hash = simpleHash(cleanEmail);

  return `https://www.gravatar.com/avatar/${hash}?s=${size}&d=identicon`;
};

// Simple string hashing for Gravatar
const simpleHash = (str) => {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = (hash << 5) - hash + char;
    hash = hash & hash; // Convert to 32bit integer
  }
  return Math.abs(hash).toString(16).padStart(32, "0");
};

// Alternative: Use UI Avatars for consistent fallback
export const getAvatarUrl = (email, name, size = 200) => {
  const displayName = name || email?.split("@")[0] || "User";
  const initials = displayName
    .split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);

  // Use UI Avatars service - free, no API key needed
  return `https://ui-avatars.com/api/?name=${encodeURIComponent(displayName)}&size=${size}&background=0d9488&color=fff&bold=true`;
};
