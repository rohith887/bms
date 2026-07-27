const QRCode = require('qrcode');
const path = require('path');
const fs = require('fs');
const pool = require('../config/database');
const logger = require('../utils/logger');

const QR_DIR = path.resolve(__dirname, '..', '..', 'uploads', 'bin_qr');
const QR_URL_PREFIX = '/uploads/bin_qr';

// Ensure directory exists on module load
if (!fs.existsSync(QR_DIR)) {
  fs.mkdirSync(QR_DIR, { recursive: true });
  logger.info('Created QR directory', { path: QR_DIR });
}

const qrCodeService = {
  async generateNextBinCode() {
    const [rows] = await pool.query(
      `SELECT GREATEST(
        MAX(CAST(SUBSTRING(COALESCE(Bin_Code, 'BIN000000'), 4) AS UNSIGNED)),
        MAX(CAST(SUBSTRING(COALESCE(QR_Code_Value, 'BIN000000'), 4) AS UNSIGNED))
      ) AS max_seq FROM bin_master`
    );
    const nextSeq = (rows[0]?.max_seq || 0) + 1;
    return `BIN${String(nextSeq).padStart(6, '0')}`;
  },

  async generateQrCode(binCode) {
    // Ensure directory exists before writing
    if (!fs.existsSync(QR_DIR)) {
      fs.mkdirSync(QR_DIR, { recursive: true });
    }

    const filename = `${binCode}.png`;
    const filepath = path.join(QR_DIR, filename);

    await QRCode.toFile(filepath, binCode, {
      type: 'png',
      width: 300,
      margin: 2,
      errorCorrectionLevel: 'H',
    });

    logger.info('QR code generated', { binCode, filepath });
    return `${QR_URL_PREFIX}/${filename}`;
  },
};

module.exports = qrCodeService;
