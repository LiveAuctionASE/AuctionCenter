export function extractAccessToken(request: {
  header(name: string): string | undefined;
}): string | null {
  const authorization = request.header('authorization');
  if (!authorization?.startsWith('Bearer ')) return null;
  const token = authorization.slice('Bearer '.length).trim();
  return token || null;
}
