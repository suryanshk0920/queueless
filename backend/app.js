const express = require('express');
const cors = require('cors');
const app = express();
const serviceRoutes = require('./routes/serviceRoutes');
const queueRoutes = require('./routes/queueRoutes');
const adminRoutes = require('./routes/adminRoutes');
const authRoutes = require('./routes/authRoutes');
const { protect, adminOnly } = require('./middleware/authMiddleware');



app.use(cors({ origin: process.env.CLIENT_URL || 'http://localhost:5173' }));
app.use(express.json());
app.use('/api/queue', queueRoutes);
app.use('/api/services', serviceRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/admin', protect, adminOnly, adminRoutes);

app.get('/', (req, res)=>{
    res.send("Queueless is running...")
});


module.exports = app;