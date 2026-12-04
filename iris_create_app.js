// Paste/run in a LOGGED-IN App Store Connect tab (appstoreconnect.apple.com), via the Chrome extension javascript tool.
// Creates the app record for a bundle id already registered (the first CI build registers it), FR primary locale, version 1.0.
// Usage: await zvCreateApp({bundleId:'com.zvisionclub.tidyblocks', sku:'tidyblocks', name:'Tidy Blocks : Puzzle de blocs'})
// Then: age rating + categories + privacy labels (copy from Gull Street 6836973837) + availability (CHN off) + price (FRA tier 0).
async function zvIris(method, path, body) {
  const r = await fetch('/iris/v1' + path, { method, headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest' }, body: body ? JSON.stringify(body) : undefined });
  const t = await r.text(); let j = null; try { j = JSON.parse(t); } catch (e) {}
  return { status: r.status, json: j, text: t.slice(0, 400) };
}
async function zvCreateApp({ bundleId, sku, name, locale = 'fr-FR' }) {
  const body = {
    data: { type: 'apps', attributes: { sku, primaryLocale: locale, bundleId },
      relationships: { appStoreVersions: { data: [{ type: 'appStoreVersions', id: '${v1}' }] }, appInfos: { data: [{ type: 'appInfos', id: '${ai}' }] } } },
    included: [
      { type: 'appStoreVersions', id: '${v1}', attributes: { platform: 'IOS', versionString: '1.0' },
        relationships: { appStoreVersionLocalizations: { data: [{ type: 'appStoreVersionLocalizations', id: '${vl}' }] } } },
      { type: 'appStoreVersionLocalizations', id: '${vl}', attributes: { locale } },
      { type: 'appInfos', id: '${ai}', relationships: { appInfoLocalizations: { data: [{ type: 'appInfoLocalizations', id: '${al}' }] } } },
      { type: 'appInfoLocalizations', id: '${al}', attributes: { locale, name } }
    ]
  };
  const r = await zvIris('POST', '/apps', body);
  return r.status === 201 ? { ok: true, id: r.json.data.id } : { ok: false, status: r.status, err: r.text };
}
