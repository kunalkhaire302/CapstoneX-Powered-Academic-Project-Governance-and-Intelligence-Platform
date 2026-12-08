function dialectOptions() {
  const mode=process.env.DB_SSL_MODE;
  if (mode && !['disable','verify-full'].includes(mode)) throw new Error('DB_SSL_MODE must be disable or verify-full');
  const url=process.env.DATABASE_URL ? new URL(process.env.DATABASE_URL) : null;
  const urlMode=url?.searchParams.get('sslmode');
  if (urlMode && !['require','verify-full','verify-ca','disable'].includes(urlMode)) throw new Error('Unsupported PostgreSQL SSL mode');
  const selected=mode || urlMode;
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
