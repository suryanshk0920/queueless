require('dotenv').config({ quiet: true });

const mongoose = require('mongoose');
const request = require('supertest');

const app = require('../../app');
const Service = require('../../models/Service');
const User = require('../../models/User');
const { createAdminToken } = require('../helpers/auth');

let api;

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

    const token = await createAdminToken();
    api = request.agent(app).set('Authorization', `Bearer ${token}`);
});

afterAll(async () => {
    await mongoose.connection.close();
});

describe('GET /api/services', () => {
    test('should return all services', async () => {
        await Service.create({
            name: 'Printing Counter',
            description: 'Document printing service'
        });

        const response = await api.get('/api/services');

        expect(response.statusCode).toBe(200);
        expect(response.body.success).toBe(true);
        expect(response.body.count).toBe(1);
        expect(response.body.data).toHaveLength(1);
    });
});

describe('POST /api/services', () => {
    test('should create a new service', async () => {
        const response = await api
            .post('/api/services')
            .send({
                name: 'Computer Lab',
                description: 'Computer lab assistance'
            });

        expect(response.statusCode).toBe(201);
        expect(response.body.success).toBe(true);
        expect(response.body.data.name).toBe('Computer Lab');
    });

    test('should reject missing name', async () => {
        const response = await api
            .post('/api/services')
            .send({
                description: 'Computer lab assistance'
            });

        expect(response.statusCode).toBe(400);
    });

    test('should reject missing description', async () => {
        const response = await api
            .post('/api/services')
            .send({
                name: 'Computer Lab'
            });

        expect(response.statusCode).toBe(400);
    });
});

describe('PATCH /api/services/:id', () => {
    test('should update a service', async () => {
        const service = await Service.create({
            name: 'Computer Lab',
            description: 'Old description'
        });

        const response = await api
            .patch(`/api/services/${service._id}`)
            .send({
                name: 'Advanced Computer Lab'
            });

        expect(response.statusCode).toBe(200);
        expect(response.body.data.name).toBe('Advanced Computer Lab');
    });
});

describe('DELETE /api/services/:id', () => {
    test('should delete a service', async () => {
        const service = await Service.create({
            name: 'Computer Lab',
            description: 'Computer lab assistance'
        });

        const response = await api
            .delete(`/api/services/${service._id}`);

        expect(response.statusCode).toBe(200);

        const deletedService = await Service.findById(service._id);

        expect(deletedService).toBeNull();
    });
});