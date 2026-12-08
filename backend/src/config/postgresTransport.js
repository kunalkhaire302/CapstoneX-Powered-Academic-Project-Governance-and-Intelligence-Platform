function dialectOptions() {
  const mode=process.env.DB_SSL_MODE;
  if (mode && !['disable', 'verify-full', 'render-private-require'].includes(mode)) {
    throw new Error('DB_SSL_MODE must be disable, verify-full, or render-private-require');
  }
  const url=process.env.DATABASE_URL ? new URL(process.env.DATABASE_URL) : null;
  const urlMode=url?.searchParams.get('sslmode');
  if (urlMode && !['require','verify-full','verify-ca','disable'].includes(urlMode)) throw new Error('Unsupported PostgreSQL SSL mode');
  const selected=mode || urlMode;
  if (selected === 'render-private-require') {
    const host = url?.hostname || process.env.DB_HOST || '';
    if (process.env.RENDER !== 'true' || !/^dpg-[a-z0-9]+(?:-a)?$/.test(host) ||
        process.env.DB_CA_CERT || (urlMode && urlMode !== 'require')) {
      throw new Error('render-private-require needs a Render internal Postgres hostname and no CA or conflicting URL SSL mode');
    }
    // Render's private Postgres listener uses a self-signed certificate.
    return { ssl: { require: true, rejectUnauthorized: false } };
  }
  const enabled=selected ? selected!=='disable' : Boolean(url || process.env.NODE_ENV==='production');
  if (!enabled) return {};
  return {ssl:{require:true,rejectUnauthorized:true,...(process.env.DB_CA_CERT && {ca:process.env.DB_CA_CERT.replace(/\\n/g,'\n')})}};
}
function databaseUrl() {
  if (!process.env.DATABASE_URL) return undefined;
  const url = new URL(process.env.DATABASE_URL);
  for (const key of [...url.searchParams.keys()]) {
    if (key==='sslmode') url.searchParams.delete(key);
    else if (key.startsWith('ssl')) throw new Error('Configure PostgreSQL TLS with DB_SSL_MODE and DB_CA_CERT.');
  }
  return url.toString();
}
module.exports={dialectOptions,databaseUrl};
