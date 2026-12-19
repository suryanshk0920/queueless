require('dotenv').config({ quiet: true });

const mongoose = require('mongoose');
const User = require('../models/User');

const [name, email, password] = process.argv.slice(2);

const run = async () => {
    if (!name || !email || !password) {
        console.log('Usage: node scripts/createAdmin.js "Name" email password');
        process.exit(1);
    }

    await mongoose.connect(process.env.MONGODB_URI);

    const existing = await User.findOne({ email: email.toLowerCase() });

    if (existing) {
        console.log('A user with this email already exists');
        await mongoose.disconnect();
        process.exit(1);
    }

    await User.create({ name, email, password, role: 'admin' });

    console.log(`Admin created: ${email}`);
    await mongoose.disconnect();
};

run().catch((error) => {
    console.error('Failed:', error.message);
    process.exit(1);
});