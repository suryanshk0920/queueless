require('dotenv').config({ quiet: true });

const mongoose = require('mongoose');
const request = require('supertest');

const app = require('../../app');
const User = require('../../models/User');
const Service = require('../../models/Service');
const { createAdminToken } = require('../helpers/auth');

let adminToken;

beforeAll(async () => {
    const testURI = process.env.MONGODB_TEST_URI;

    if (!testURI) {
        throw new Error('MONGODB_TEST_URI is missing');
    }

    const dbName = new URL(testURI).pathname.replace('/', '');

    if (dbName !== 'test_db') {
        throw new Error(`Tests must use the test_db database, got "${dbName}"`);
    }

    if (testURI === process.env.MONGODB_URI) {
        throw new Error('Test URI must not equal the main database URI');
    }

    await mongoose.connect(testURI);
});

beforeEach(async () => {
    await User.deleteMany({});
    await Service.deleteMany({});

    adminToken = await createAdminToken();
});

afterAll(async () => {
    await mongoose.connection.close();
});

describe('POST /api/auth/register', () => {
    test('should register a new customer and return a token', async () => {
        const response = await request(app)
            .post('/api/auth/register')
            .send({
                name: 'Test Customer',
                email: 'customer@test.com',
                password: 'password123'
            });

        expect(response.statusCode).toBe(201);
        expect(response.body.success).toBe(true);
        expect(response.body.data.token).toBeDefined();
        expect(response.body.data.user.name).toBe('Test Customer');
        expect(response.body.data.user.email).toBe('customer@test.com');
        expect(response.body.data.user.role).toBe('customer');
        expect(response.body.data.user.password).toBeUndefined();
    });

    test('should ignore a role sent in the request body', async () => {
        const response = await request(app)
            .post('/api/auth/register')
            .send({
                name: 'Sneaky User',
                email: 'sneaky@test.com',
                password: 'password123',
                role: 'admin'
            });

        expect(response.statusCode).toBe(201);
        expect(response.body.data.user.role).toBe('customer');
    });

    test('should reject a duplicate email', async () => {
        await request(app)
            .post('/api/auth/register')
            .send({
                name: 'Test Customer',
                email: 'customer@test.com',
                password: 'password123'
            });

        const response = await request(app)
            .post('/api/auth/register')
            .send({
                name: 'Second Customer',
                email: 'Customer@Test.com',
                password: 'password456'
            });

        expect(response.statusCode).toBe(400);
        expect(response.body.message).toBe('An account with this email already exists');
    });

    test('should reject missing fields', async () => {
        const response = await request(app)
            .post('/api/auth/register')
            .send({ email: 'customer@test.com', password: 'password123' });

        expect(response.statusCode).toBe(400);
    });

    test('should reject a blank name', async () => {
        const response = await request(app)
            .post('/api/auth/register')
            .send({
                name: '   ',
                email: 'customer@test.com',
                password: 'password123'
            });

        expect(response.statusCode).toBe(400);
    });

    test('should reject a password shorter than 8 characters', async () => {
        const response = await request(app)
            .post('/api/auth/register')
            .send({
                name: 'Test Customer',
                email: 'customer@test.com',
                password: 'short'
            });

        expect(response.statusCode).toBe(400);
        expect(response.body.message).toBe('Password must be at least 8 characters');
    });
});

describe('POST /api/auth/login with a registered account', () => {
    test('should log in with the registered email and password', async () => {
        await request(app)
            .post('/api/auth/register')
            .send({
                name: 'Test Customer',
                email: 'customer@test.com',
                password: 'password123'
            });

        const response = await request(app)
            .post('/api/auth/login')
            .send({ email: 'customer@test.com', password: 'password123' });

        expect(response.statusCode).toBe(200);
        expect(response.body.success).toBe(true);
        expect(response.body.data.token).toBeDefined();
        expect(response.body.data.user.role).toBe('customer');
    });

    test('should reject a wrong password', async () => {
        await request(app)
            .post('/api/auth/register')
            .send({
                name: 'Test Customer',
                email: 'customer@test.com',
                password: 'password123'
            });

        const response = await request(app)
            .post('/api/auth/login')
            .send({ email: 'customer@test.com', password: 'wrongpassword' });

        expect(response.statusCode).toBe(401);
    });
});

describe('Admin API protection', () => {
    test('should reject a request without a token', async () => {
        const service = await Service.create({
            name: 'Printing Counter',
            description: 'Document printing service'
        });

        const response = await request(app)
            .get(`/api/admin/queue/${service._id}`);

        expect(response.statusCode).toBe(401);
    });

    test('should reject a customer token', async () => {
        const service = await Service.create({
            name: 'Printing Counter',
            description: 'Document printing service'
        });

        const registerRes = await request(app)
            .post('/api/auth/register')
            .send({
                name: 'Test Customer',
                email: 'customer@test.com',
                password: 'password123'
            });

        const response = await request(app)
            .get(`/api/admin/queue/${service._id}`)
            .set('Authorization', `Bearer ${registerRes.body.data.token}`);

        expect(response.statusCode).toBe(403);
    });

    test('should allow an admin token', async () => {
        const service = await Service.create({
            name: 'Printing Counter',
            description: 'Document printing service'
        });

        const response = await request(app)
            .get(`/api/admin/queue/${service._id}`)
            .set('Authorization', `Bearer ${adminToken}`);

        expect(response.statusCode).toBe(200);
    });
});
