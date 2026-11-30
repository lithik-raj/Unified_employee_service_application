const router = require('express').Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const axios = require('axios');
const { auth } = require('../middleware/auth');
const Ticket = require('../models/Ticket');
const mlEngine = require('../utils/mlEngine');

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const dir = path.join(__dirname, '../uploads/screenshots');
    fs.mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  filename: (req, file, cb) => cb(null, `${Date.now()}-${file.originalname}`)
});
const upload = multer({ storage });

// AI ticket suggestion (call ML service or fallback to built-in calibrated ML engine)
async function getAISuggestion(text) {
  const cleanText = String(text || '').trim() || 'General workplace support request';
  if (process.env.ML_SERVICE_URL) {
    try {
      const { data } = await axios.post(`${process.env.ML_SERVICE_URL.replace(/\/+$/, '')}/classify-ticket`, { text: cleanText }, { timeout: 2500 });
      return data;
    } catch {}
  }
  return mlEngine.classifyTicket(cleanText);
}

// Create ticket
router.post('/', auth, upload.single('screenshot'), async (req, res) => {
  try {
    const { title, description, priority } = req.body;
    const { category, suggestion } = await getAISuggestion(`${title} ${description}`);
    const ticket = await Ticket.create({
      title, description, priority,
      category: req.body.category || category,
      createdBy: req.userId,
      screenshot: req.file ? `/uploads/screenshots/${req.file.filename}` : '',
      aiSuggestion: suggestion,
      aiCategory: category,
      slaDeadline: new Date(Date.now() + 48 * 60 * 60 * 1000),
    });
    req.io?.emit('new-ticket', { ticketId: ticket.ticketId, category: ticket.category });
    res.status(201).json({ ticket, category });
  } catch (err) { res.status(500).json({ message: err.message }); }
});

// My tickets
router.get('/my', auth, async (req, res) => {
  try {
    const tickets = await Ticket.find({ createdBy: req.userId }).sort({ createdAt: -1 }).limit(20);
    res.json(tickets);
  } catch (err) { res.status(500).json({ message: err.message }); }
});

// All tickets
router.get('/', auth, async (req, res) => {
  try {
    const { status, category, page = 1 } = req.query;
    const filter = {};
    if (status) filter.status = status;
    if (category) filter.category = category;
    const tickets = await Ticket.find(filter)
      .populate('createdBy', 'name email department')
      .populate('assignedTo', 'name')
      .sort({ createdAt: -1 })
      .limit(50).skip((page - 1) * 50);
    res.json(tickets);
  } catch (err) { res.status(500).json({ message: err.message }); }
});

// Update ticket
router.patch('/:id', auth, async (req, res) => {
  try {
    const ticket = await Ticket.findByIdAndUpdate(req.params.id, req.body, { new: true });
    if (ticket.status === 'Resolved') ticket.resolvedAt = new Date();
    await ticket.save();
    req.io?.to(`user-${ticket.createdBy}`).emit('ticket-updated', { ticketId: ticket.ticketId, status: ticket.status });
    res.json(ticket);
  } catch (err) { res.status(500).json({ message: err.message }); }
});

// AI suggestion for text
router.post('/suggest', auth, async (req, res) => {
  try {
    const { text } = req.body;
    const result = await getAISuggestion(text);
    res.json(result);
  } catch (err) { res.status(500).json({ message: err.message }); }
});

module.exports = router;
