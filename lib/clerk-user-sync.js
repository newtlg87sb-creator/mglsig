function isObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function toIsoTimestamp(value) {
  if (typeof value !== 'number' && typeof value !== 'string') return null;
  const timestamp = typeof value === 'number' ? value : Date.parse(value);
  if (!Number.isFinite(timestamp)) return null;
  return new Date(timestamp).toISOString();
}

export function toSupabaseClerkProfile(user, { now = new Date() } = {}) {
  if (!user || typeof user.id !== 'string' || !user.id) {
    throw new TypeError('A Clerk user ID is required');
  }

  const emailAddresses = Array.isArray(user.email_addresses) ? user.email_addresses : [];
  const primaryEmail = emailAddresses.find(
    (email) => email.id === user.primary_email_address_id
  );

  return {
    clerk_user_id: user.id,
    external_id: typeof user.external_id === 'string' ? user.external_id : null,
    email: typeof primaryEmail?.email_address === 'string' ? primaryEmail.email_address : null,
    email_verified: primaryEmail?.verification?.status === 'verified',
    email_addresses: emailAddresses,
    primary_email_address_id: user.primary_email_address_id || null,
    phone_numbers: Array.isArray(user.phone_numbers) ? user.phone_numbers : [],
    primary_phone_number_id: user.primary_phone_number_id || null,
    username: typeof user.username === 'string' ? user.username : null,
    first_name: typeof user.first_name === 'string' ? user.first_name : null,
    last_name: typeof user.last_name === 'string' ? user.last_name : null,
    image_url: typeof user.image_url === 'string' ? user.image_url : null,
    public_metadata: isObject(user.public_metadata) ? user.public_metadata : {},
    unsafe_metadata: isObject(user.unsafe_metadata) ? user.unsafe_metadata : {},
    banned: user.banned === true,
    locked: user.locked === true,
    clerk_created_at: toIsoTimestamp(user.created_at),
    clerk_updated_at: toIsoTimestamp(user.updated_at),
    last_sign_in_at: toIsoTimestamp(user.last_sign_in_at),
    deleted_at: null,
    synced_at: now.toISOString()
  };
}
