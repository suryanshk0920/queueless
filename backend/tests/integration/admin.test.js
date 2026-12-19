require('dotenv').config({ quiet: true });

const mongoose = require('mongoose');
const request = require('supertest');

const app = require('../../app');
const Service = require('../../models/Service');
const Token = require('../../models/Token');
const Counter = require('../../models/Counter');
const User = require('../../models/User');
const { createAdminToken } = require('../helpers/auth');

const getToday = () => {
    const date = new Date();
    date.setHours(0, 0, 0, 0);
    return date;
};

let service;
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
    await Token.deleteMany({});
    await Counter.deleteMany({});

    const token = await createAdminToken();
    api = request.agent(app).set('Authorization', `Bearer ${token}`);

    service = await Service.create({
        name: 'Printing Counter',
        description: 'Document printing service'
    });
});

afterAll(async () => {
    await mongoose.connection.close();
});

describe('PATCH /api/admin/queue/:serviceId/next', () => {
    test('should call the lowest waiting token', async () => {
        const today = getToday();

        await Token.create({
            service: service._id, tokenNumber: 1, queueDate: today, status: 'completed'
        });
        await Token.create({ service: service._id, tokenNumber: 2, queueDate: today });
        await Token.create({ service: service._id, tokenNumber: 3, queueDate: today });
        await Token.create({ service: service._id, tokenNumber: 4, queueDate: today });

        const response = await api
            .patch(`/api/admin/queue/${service._id}/next`);

        expect(response.statusCode).toBe(200);
        expect(response.body.success).toBe(true);
        expect(response.body.data.tokenNumber).toBe(2);
        expect(response.body.data.status).toBe('called');

        // Token 3 and 4 must be untouched
        const third = await Token.findOne({ service: service._id, tokenNumber: 3 });
        expect(third.status).toBe('waiting');
    });

    test('should call tokens in order on repeated calls', async () => {
        const today = getToday();

        await Token.create({ service: service._id, tokenNumber: 1, queueDate: today });
        await Token.create({ service: service._id, tokenNumber: 2, queueDate: today });

        const first = await api
            .patch(`/api/admin/queue/${service._id}/next`);
        const second = await api
            .patch(`/api/admin/queue/${service._id}/next`);

        expect(first.body.data.tokenNumber).toBe(1);
        expect(second.body.data.tokenNumber).toBe(2);
    });

    test('should skip cancelled tokens', async () => {
        const today = getToday();

        await Token.create({
            service: service._id, tokenNumber: 1, queueDate: today, status: 'cancelled'
        });
        await Token.create({ service: service._id, tokenNumber: 2, queueDate: today });

        const response = await api
            .patch(`/api/admin/queue/${service._id}/next`);

        expect(response.statusCode).toBe(200);
        expect(response.body.data.tokenNumber).toBe(2);
    });

    test('should return 404 when there are no waiting tokens', async () => {
        const today = getToday();

        await Token.create({
            service: service._id, tokenNumber: 1, queueDate: today, status: 'called'
        });

        const response = await api
            .patch(`/api/admin/queue/${service._id}/next`);

        expect(response.statusCode).toBe(404);
        expect(response.body.message).toBe('No waiting tokens');
    });

    test('should return 404 for an empty queue', async () => {
        const response = await api
            .patch(`/api/admin/queue/${service._id}/next`);

        expect(response.statusCode).toBe(404);
    });

    test('should ignore waiting tokens from another date', async () => {
        const yesterday = getToday();
        yesterday.setDate(yesterday.getDate() - 1);

        await Token.create({ service: service._id, tokenNumber: 1, queueDate: yesterday });

        const response = await api
            .patch(`/api/admin/queue/${service._id}/next`);

        expect(response.statusCode).toBe(404);
    });

    test('should ignore waiting tokens from another service', async () => {
        const otherService = await Service.create({
            name: 'Library Helpdesk',
            description: 'Library assistance'
        });

        await Token.create({
            service: otherService._id, tokenNumber: 1, queueDate: getToday()
        });

        const response = await api
            .patch(`/api/admin/queue/${service._id}/next`);

        expect(response.statusCode).toBe(404);
    });

    test('should reject an invalid service ID', async () => {
        const response = await api
            .patch('/api/admin/queue/abc123/next');

        expect(response.statusCode).toBe(400);
    });

    test('should return 404 for a non-existent service', async () => {
        const response = await api
            .patch(`/api/admin/queue/${new mongoose.Types.ObjectId()}/next`);

        expect(response.statusCode).toBe(404);
        expect(response.body.message).toBe('Service not found');
    });
});

describe('GET /api/admin/queue/:serviceId', () => {
    test('should return an empty queue summary', async () => {
        const response = await api
            .get(`/api/admin/queue/${service._id}`);

        expect(response.statusCode).toBe(200);
        expect(response.body.success).toBe(true);
        expect(response.body.data.currentlyServing).toBeNull();
        expect(response.body.data.counts).toEqual({
            waiting: 0,
            called: 0,
            completed: 0,
            cancelled: 0
        });
        expect(response.body.data.tokens).toEqual([]);
    });

    test('should return counts, serving token and sorted tokens', async () => {
        const today = getToday();

        await Token.create({
            service: service._id, tokenNumber: 1, queueDate: today, status: 'completed'
        });
        await Token.create({
            service: service._id, tokenNumber: 2, queueDate: today, status: 'called'
        });
        await Token.create({
            service: service._id, tokenNumber: 3, queueDate: today
        });
        await Token.create({
            service: service._id, tokenNumber: 4, queueDate: today
        });
        await Token.create({
            service: service._id, tokenNumber: 5, queueDate: today, status: 'cancelled'
        });

        const response = await api
            .get(`/api/admin/queue/${service._id}`);

        expect(response.statusCode).toBe(200);
        expect(response.body.data.service.name).toBe('Printing Counter');
        expect(response.body.data.currentlyServing.tokenNumber).toBe(2);
        expect(response.body.data.counts).toEqual({
            waiting: 2,
            called: 1,
            completed: 1,
            cancelled: 1
        });

        const numbers = response.body.data.tokens.map(t => t.tokenNumber);
        expect(numbers).toEqual([1, 2, 3, 4, 5]);
    });

    test('should not include tokens from another date', async () => {
        const yesterday = getToday();
        yesterday.setDate(yesterday.getDate() - 1);

        await Token.create({
            service: service._id, tokenNumber: 1, queueDate: yesterday
        });

        const response = await api
            .get(`/api/admin/queue/${service._id}`);

        expect(response.body.data.tokens).toHaveLength(0);
        expect(response.body.data.counts.waiting).toBe(0);
    });

    test('should not include tokens from another service', async () => {
        const otherService = await Service.create({
            name: 'Library Helpdesk',
            description: 'Library assistance'
        });

        await Token.create({
            service: otherService._id, tokenNumber: 1, queueDate: getToday()
        });

        const response = await api
            .get(`/api/admin/queue/${service._id}`);

        expect(response.body.data.tokens).toHaveLength(0);
    });

    test('should reject an invalid service ID', async () => {
        const response = await api
            .get('/api/admin/queue/abc123');

        expect(response.statusCode).toBe(400);
    });

    test('should return 404 for a non-existent service', async () => {
        const response = await api
            .get(`/api/admin/queue/${new mongoose.Types.ObjectId()}`);

        expect(response.statusCode).toBe(404);
    });
});