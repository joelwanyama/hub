// Match URLs may be stored on the device or returned by a third-party feed.
// Never send users or stored query parameters to an untrusted destination.
export function safeCamelMatchUrl(value: string): string {
  try {
    const url = new URL(value);
    if (url.origin === 'https://www.camel1.tv' && !url.username && !url.password && /^\/football\/match-[a-z0-9-]+\/(?:live\/|animation\/)?[a-z0-9]+\/?$/i.test(url.pathname)) return url.origin + url.pathname;
  } catch { /* Use the source home page when a saved URL is malformed. */ }
  return 'https://www.camel1.tv/';
}
