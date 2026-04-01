const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const promClient = require('prom-client');
const winston = require('winston');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 8080;
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://admin:password123@localhost:27017/demodb?authSource=admin';

// ============================================
// LOGGING CONFIGURATION (Winston)
// ============================================
const logger = winston.createLogger({
  level: 'info',
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.json()
  ),
  transports: [
    new winston.transports.Console({
      format: winston.format.combine(
        winston.format.colorize(),
        winston.format.simple()
      )
    })
  ]
});

// ============================================
// PROMETHEUS METRICS CONFIGURATION
// ============================================
const register = new promClient.Registry();

// Default metrics (CPU, memory, etc.)
promClient.collectDefaultMetrics({ register });

// Custom metrics
const httpRequestDuration = new promClient.Histogram({
  name: 'http_request_duration_seconds',
  help: 'Duration of HTTP requests in seconds',
  labelNames: ['method', 'route', 'status_code'],
  buckets: [0.001, 0.005, 0.01, 0.05, 0.1, 0.5, 1, 5]
});

const httpRequestTotal = new promClient.Counter({
  name: 'http_requests_total',
  help: 'Total number of HTTP requests',
  labelNames: ['method', 'route', 'status_code']
});

const dbQueryDuration = new promClient.Histogram({
  name: 'db_query_duration_seconds',
  help: 'Duration of database queries in seconds',
  labelNames: ['operation'],
  buckets: [0.001, 0.01, 0.1, 0.5, 1, 2, 5]
});

const activeConnections = new promClient.Gauge({
  name: 'active_connections',
  help: 'Number of active connections'
});

register.registerMetric(httpRequestDuration);
register.registerMetric(httpRequestTotal);
register.registerMetric(dbQueryDuration);
register.registerMetric(activeConnections);

// ============================================
// MIDDLEWARE
// ============================================
app.use(cors());
app.use(express.json());

// Metrics middleware
app.use((req, res, next) => {
  const start = Date.now();
  activeConnections.inc();

  res.on('finish', () => {
    const duration = (Date.now() - start) / 1000;
    const route = req.route ? req.route.path : req.path;
    
    httpRequestDuration.labels(req.method, route, res.statusCode).observe(duration);
    httpRequestTotal.labels(req.method, route, res.statusCode).inc();
    activeConnections.dec();
    
    // Log request
    logger.info('HTTP Request', {
      method: req.method,
      path: req.path,
      status: res.statusCode,
      duration: duration,
      ip: req.ip
    });
  });

  next();
});

// ============================================
// MONGODB CONNECTION
// ============================================
mongoose.connect(MONGODB_URI, {
  useNewUrlParser: true,
  useUnifiedTopology: true
})
.then(() => {
  logger.info('Connected to MongoDB successfully');
})
.catch(err => {
  logger.error('MongoDB connection error', { error: err.message });
  process.exit(1);
});

// Mongoose Schema
const ItemSchema = new mongoose.Schema({
  name: { type: String, required: true },
  description: String,
  quantity: { type: Number, default: 0 },
  createdAt: { type: Date, default: Date.now }
});

const Item = mongoose.model('Item', ItemSchema);

// ============================================
// ROUTES
// ============================================

// Health check
app.get('/health', (req, res) => {
  const health = {
    status: 'UP',
    timestamp: new Date().toISOString(),
    mongodb: mongoose.connection.readyState === 1 ? 'Connected' : 'Disconnected'
  };
  
  logger.info('Health check', health);
  res.json(health);
});

// Metrics endpoint for Prometheus
app.get('/metrics', async (req, res) => {
  res.set('Content-Type', register.contentType);
  res.end(await register.metrics());
});

// Get all items
app.get('/api/items', async (req, res) => {
  const startTime = Date.now();
  
  try {
    const items = await Item.find().sort({ createdAt: -1 });
    
    const duration = (Date.now() - startTime) / 1000;
    dbQueryDuration.labels('find').observe(duration);
    
    logger.info('Fetched items', { count: items.length, duration });
    res.json(items);
  } catch (error) {
    logger.error('Error fetching items', { error: error.message });
    res.status(500).json({ error: error.message });
  }
});

// Get single item
app.get('/api/items/:id', async (req, res) => {
  const startTime = Date.now();
  
  try {
    const item = await Item.findById(req.params.id);
    
    const duration = (Date.now() - startTime) / 1000;
    dbQueryDuration.labels('findById').observe(duration);
    
    if (!item) {
      logger.warn('Item not found', { id: req.params.id });
      return res.status(404).json({ error: 'Item not found' });
    }
    
    logger.info('Fetched item', { id: req.params.id, duration });
    res.json(item);
  } catch (error) {
    logger.error('Error fetching item', { id: req.params.id, error: error.message });
    res.status(500).json({ error: error.message });
  }
});

// Create item
app.post('/api/items', async (req, res) => {
  const startTime = Date.now();
  
  try {
    const item = new Item(req.body);
    await item.save();
    
    const duration = (Date.now() - startTime) / 1000;
    dbQueryDuration.labels('create').observe(duration);
    
    logger.info('Created item', { 
      id: item._id, 
      name: item.name,
      duration 
    });
    
    res.status(201).json(item);
  } catch (error) {
    logger.error('Error creating item', { error: error.message });
    res.status(400).json({ error: error.message });
  }
});

// Update item
app.put('/api/items/:id', async (req, res) => {
  const startTime = Date.now();
  
  try {
    const item = await Item.findByIdAndUpdate(
      req.params.id,
      req.body,
      { new: true, runValidators: true }
    );
    
    const duration = (Date.now() - startTime) / 1000;
    dbQueryDuration.labels('update').observe(duration);
    
    if (!item) {
      logger.warn('Item not found for update', { id: req.params.id });
      return res.status(404).json({ error: 'Item not found' });
    }
    
    logger.info('Updated item', { id: req.params.id, duration });
    res.json(item);
  } catch (error) {
    logger.error('Error updating item', { id: req.params.id, error: error.message });
    res.status(400).json({ error: error.message });
  }
});

// Delete item
app.delete('/api/items/:id', async (req, res) => {
  const startTime = Date.now();
  
  try {
    const item = await Item.findByIdAndDelete(req.params.id);
    
    const duration = (Date.now() - startTime) / 1000;
    dbQueryDuration.labels('delete').observe(duration);
    
    if (!item) {
      logger.warn('Item not found for deletion', { id: req.params.id });
      return res.status(404).json({ error: 'Item not found' });
    }
    
    logger.info('Deleted item', { id: req.params.id, duration });
    res.json({ message: 'Item deleted successfully' });
  } catch (error) {
    logger.error('Error deleting item', { id: req.params.id, error: error.message });
    res.status(500).json({ error: error.message });
  }
});

// Test error endpoint (for demo purposes)
app.get('/api/error-test', (req, res) => {
  logger.error('Test error triggered', { 
    message: 'This is a test error for monitoring demo',
    severity: 'high'
  });
  
  res.status(500).json({ 
    error: 'Test error',
    message: 'This error was triggered intentionally for testing'
  });
});

// 404 handler
app.use((req, res) => {
  logger.warn('Route not found', { path: req.path, method: req.method });
  res.status(404).json({ error: 'Route not found' });
});

// Error handler
app.use((err, req, res, next) => {
  logger.error('Unhandled error', { 
    error: err.message, 
    stack: err.stack 
  });
  
  res.status(500).json({ 
    error: 'Internal server error',
    message: err.message
  });
});

// ============================================
// START SERVER
// ============================================
app.listen(PORT, () => {
  logger.info(`Backend server started`, { 
    port: PORT,
    environment: process.env.NODE_ENV || 'development',
    mongodbUri: MONGODB_URI.replace(/\/\/[^:]+:[^@]+@/, '//***:***@') // Hide credentials in logs
  });
});

// Graceful shutdown
process.on('SIGTERM', () => {
  logger.info('SIGTERM received, closing server gracefully');
  mongoose.connection.close();
  process.exit(0);
});