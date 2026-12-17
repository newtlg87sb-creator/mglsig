export default async function handler(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const publishableKey =
    process.env.CLERK_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY ||
    '';

  if (!publishableKey) {
    return res.status(503).json({ error: 'Clerk publishable key is not configured' });
  }

  res.setHeader('Cache-Control', 'no-store');
  return res.status(200).json({ publishableKey });
}
