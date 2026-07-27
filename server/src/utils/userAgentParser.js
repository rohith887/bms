const { UAParser } = require('ua-parser-js');

function parseUserAgent(uaString) {
  if (!uaString) {
    return { browser: null, os: null, platform: 'Desktop', deviceLabel: null };
  }
  const p = new UAParser(uaString);
  const browser = p.getBrowser();
  const os = p.getOS();
  const device = p.getDevice();
  return {
    browser: browser.name ? `${browser.name} ${browser.version || ''}`.trim() : null,
    os: os.name ? `${os.name} ${os.version || ''}`.trim() : null,
    platform: device.type || 'Desktop',
    deviceLabel: device.vendor && device.model
      ? `${device.vendor} ${device.model}`
      : (device.model || null),
  };
}

module.exports = { parseUserAgent };
