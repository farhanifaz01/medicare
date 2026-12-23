const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const env = require('./config/env');
const { getClientType } = require('./config/db');
const { errorHandler, notFoundHandler } = require('./middleware/errorHandler');
const { createRateLimiter } = require('./middleware/rateLimit');

const authRoutes = require('./routes/auth.routes');
const specialtiesRoutes = require('./routes/specialties.routes');
const doctorsRoutes = require('./routes/doctors.routes');
const appointmentsRoutes = require('./routes/appointments.routes');
const notificationsRoutes = require('./routes/notifications.routes');
const reviewsRoutes = require('./routes/reviews.routes');
const contactRoutes = require('./routes/contact.routes');
const adminRoutes = require('./routes/admin.routes');

const app = express();
const allowedOrigins = env.corsOrigin.split(',').map((o) => o.trim()).filter(Boolean);

app.use(helmet({ crossOriginResourcePolicy: false }));
app.use(
  cors({
    origin: allowedOrigins,
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  })
);
app.use(express.json({ limit: '1mb' }));

// Origin verification defense-in-depth against cross-site request forgery
app.use((req, res, next) => {
  if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) {
    const origin = req.headers.origin;
    if (origin && !allowedOrigins.includes(origin)) {
      return res.status(403).json({ message: 'Forbidden cross-origin request.' });
    }
  }
  next();
});

const authLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 60,
  message: 'Too many authentication attempts. Please wait a moment and try again.',
});
const contactLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 20,
  message: 'Too many contact submissions. Please try again later.',
});

app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    service: 'MediCare API',
    database: getClientType(),
    timestamp: new Date().toISOString(),
  });
});

app.use('/api/auth', authLimiter, authRoutes);
app.use('/api/specialties', specialtiesRoutes);
app.use('/api/doctors', doctorsRoutes);
app.use('/api/appointments', appointmentsRoutes);
app.use('/api/notifications', notificationsRoutes);
app.use('/api/reviews', reviewsRoutes);
app.use('/api/contact', contactLimiter, contactRoutes);
app.use('/api/admin', adminRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

module.exports = app;
