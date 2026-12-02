export function isSameOriginRequest(request) {
  const originHeader = request.headers.get('origin');
  const host = request.headers.get('x-forwarded-host')?.split(',')[0]?.trim()
    || request.headers.get('host');
  if (!originHeader || !host) return false;

  try {
    const origin = new URL(originHeader);
    const forwardedProtocol = request.headers.get('x-forwarded-proto')?.split(',')[0]?.trim();
    const protocol = forwardedProtocol ? `${forwardedProtocol}:` : new URL(request.url).protocol;
    if (!['http:', 'https:'].includes(protocol)) return false;
    return origin.origin === new URL(`${protocol}//${host}`).origin;
  } catch {
    return false;
  }
}
