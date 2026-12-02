// Dynamic layer over app.json. Everything lives in app.json; this only lets
// scripts/publish-ota.mjs publish an OTA update to an older installed build by
// overriding runtimeVersion for one `eas update` run (OTA_RUNTIME_VERSION).
// Without that env var the config is exactly app.json.
module.exports = ({ config }) => {
  const runtime = process.env.OTA_RUNTIME_VERSION;
  return runtime ? { ...config, runtimeVersion: runtime } : config;
};
