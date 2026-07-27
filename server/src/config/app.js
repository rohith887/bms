const express = require('express');
const helmet = require('helmet');
const app = express();
const corsMiddleware = require('./cors');
app.use(corsMiddleware);
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
      fontSrc: ["'self'", 'https://fonts.gstatic.com'],
      imgSrc: ["'self'", 'data:'],
      connectSrc: ["'self'"],
    },
  },
  frameguard: { action: 'deny' },
  referrerPolicy: { policy: 'no-referrer' },
  hsts: process.env.NODE_ENV === 'production' ? {
    maxAge: 31536000,
    includeSubDomains: true,
    preload: true,
  } : false,
}));

const cookieParser = require('cookie-parser');
const { GENERAL_LIMIT } = require('../middleware/requestSizeLimit');
app.use(express.json({ limit: GENERAL_LIMIT }));
app.use(express.urlencoded({ extended: true, limit: GENERAL_LIMIT }));
app.use(cookieParser());

const requestLogger = require('../middleware/requestLogger');
app.use(requestLogger);

const resolveAssignment = require('../middleware/resolveAssignment');
app.use(resolveAssignment);

const path = require('path');
const fs = require('fs');
const qrCodeService = require('../services/qrCode.service');
const qrDir = path.resolve(__dirname, '..', '..', 'uploads', 'bin_qr');

app.use('/uploads/bin_qr', (req, res, next) => {
  if (!req.path.endsWith('.png')) return next();
  const filePath = path.join(qrDir, req.path);
  if (fs.existsSync(filePath)) return next();
  const binCode = path.basename(req.path, '.png');
  if (!/^BIN\d{6,}$/i.test(binCode)) return next();
  if (!fs.existsSync(qrDir)) {
    fs.mkdirSync(qrDir, { recursive: true });
  }
  qrCodeService.generateQrCode(binCode)
    .then(() => next())
    .catch((err) => {
      console.error(`[QR Lazy Gen] Failed for ${binCode}:`, err.message);
      next();
    });
});

app.use('/uploads/bin_qr', express.static(qrDir));

const routes = require('../routes/index');
app.use('/api', routes);

const errorHandler = require('../middleware/errorHandler');
app.use(errorHandler);

app.use((_req, res) => {
  res.status(404).json({
    success: false,
    data: null,
    error: {
      code: 'NOT_FOUND',
      message: `Route ${_req.method} ${_req.originalUrl} not found`,
    },
  });
});

module.exports = app;