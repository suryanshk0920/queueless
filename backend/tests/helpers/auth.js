const User = require('../../models/User');
const generateToken = require('../../utils/generateToken');

const createAdminToken = async () => {
    const admin = await User.create({
        name: 'Test Admin',
        email: 'admin@test.com',
        password: 'password123',
        role: 'admin'
    });

    return generateToken(admin);
};

module.exports = { createAdminToken };