require('dotenv').config();

const mongoose = require('mongoose');
const request = require('supertest');

const app = require('../../app');
const Service = require('../../models/Service');
const Token = require('../../models/Token');
const Counter = require('../../models/Counter');

// Helper: today's date at local midnight (same as the controllers)
const getToday = () => {
    const date = new Date();
    date.setHours(0, 0, 0, 0);
    return date;
};

let service;

beforeAll(async () => {
    const testURI = process.env.MONGODB_TEST_URI;

    if (!testURI) {
        throw new Error('MONGODB_TEST_URI is missing');
    }

    if (!testURI.includes('test')) {
        throw new Error('Tests must use the test database');
    }

    await mongoose.connect(testURI);
});

beforeEach(async () => {
    await Service.deleteMany({});
    await Token.deleteMany({});
    await Counter.deleteMany({});

    service = await Service.create({
        name: 'Printing Counter',
        description: 'Document printing service'
    });
});

afterAll(async () => {
    await mongoose.connection.close();
});

describe('POST /api/queue/join', () => {
    test('should create the first token with number 1', async () => {
        const response = await request(app)
            .post('/api/queue/join')
            .send({ serviceId: service._id });

        expect(response.statusCode).toBe(201);
        expect(response.body.success).toBe(true);
        expect(response.body.data.tokenNumber).toBe(1);
        expect(response.body.data.status).toBe('waiting');
    });

    test('should give sequential token numbers', async () => {
        await request(app).post('/api/queue/join').send({ serviceId: service._id });
        const response = await request(app)
            .post('/api/queue/join')
            .send({ serviceId: service._id });

        expect(response.statusCode).toBe(201);
        expect(response.body.data.tokenNumber).toBe(2);
    });

    test('should keep separate counters for different services', async () => {
        const otherService = await Service.create({
            name: 'Library Helpdesk',
            description: 'Library assistance'
        });

        await request(app).post('/api/queue/join').send({ serviceId: service._id });
        const response = await request(app)
            .post('/api/queue/join')
            .send({ serviceId: otherService._id });

        expect(response.body.data.tokenNumber).toBe(1);
    });

    test('should reject an invalid service ID', async () => {
        const response = await request(app)
            .post('/api/queue/join')
            .send({ serviceId: 'abc123' });

        expect(response.statusCode).toBe(400);
    });

    test('should reject a missing service ID', async () => {
        const response = await request(app)
            .post('/api/queue/join')
            .send({});

        expect(response.statusCode).toBe(400);
    });

    test('should return 404 for a non-existent service', async () => {
        const response = await request(app)
            .post('/api/queue/join')
            .send({ serviceId: new mongoose.Types.ObjectId() });

        expect(response.statusCode).toBe(404);
    });

    test('should reject joining an inactive service', async () => {
        service.isActive = false;
        await service.save();

        const response = await request(app)
            .post('/api/queue/join')
            .send({ serviceId: service._id });

        expect(response.statusCode).toBe(400);
    });

    test('should reject joining when existingTokenId is a waiting token today', async () => {
        const existing = await Token.create({
            service: service._id,
            tokenNumber: 1,
            queueDate: getToday(),
            status: 'waiting'
        });

        const response = await request(app)
            .post('/api/queue/join')
            .send({ serviceId: service._id, existingTokenId: existing._id });

        expect(response.statusCode).toBe(400);
        expect(response.body.success).toBe(false);
        expect(response.body.message).toBe('You already have a token in the queue');
        expect(await Token.countDocuments()).toBe(1);
        expect(await Counter.countDocuments()).toBe(0);
    });

    test('should reject joining when existingTokenId is a called token today', async () => {
        const existing = await Token.create({
            service: service._id,
            tokenNumber: 1,
            queueDate: getToday(),
            status: 'called'
        });

        const response = await request(app)
            .post('/api/queue/join')
            .send({ serviceId: service._id, existingTokenId: existing._id });

        expect(response.statusCode).toBe(400);
        expect(response.body.message).toBe('You already have a token in the queue');
    });

    test('should reject joining a different service while existingTokenId is active', async () => {
        const otherService = await Service.create({
            name: 'Library Helpdesk',
            description: 'Library assistance'
        });
        const existing = await Token.create({
            service: service._id,
            tokenNumber: 1,
            queueDate: getToday(),
            status: 'waiting'
        });

        const response = await request(app)
            .post('/api/queue/join')
            .send({ serviceId: otherService._id, existingTokenId: existing._id });

        expect(response.statusCode).toBe(400);
        expect(response.body.message).toBe('You already have a token in the queue');
    });

    test('should allow joining when existingTokenId is completed', async () => {
        const existing = await Token.create({
            service: service._id,
            tokenNumber: 1,
            queueDate: getToday(),
            status: 'completed'
        });

        const response = await request(app)
            .post('/api/queue/join')
            .send({ serviceId: service._id, existingTokenId: existing._id });

        expect(response.statusCode).toBe(201);
    });

    test('should allow joining when existingTokenId is cancelled', async () => {
        const existing = await Token.create({
            service: service._id,
            tokenNumber: 1,
            queueDate: getToday(),
            status: 'cancelled'
        });

        const response = await request(app)
            .post('/api/queue/join')
            .send({ serviceId: service._id, existingTokenId: existing._id });

        expect(response.statusCode).toBe(201);
    });

    test('should allow joining when existingTokenId is from yesterday', async () => {
        const yesterday = getToday();
        yesterday.setDate(yesterday.getDate() - 1);

        const existing = await Token.create({
            service: service._id,
            tokenNumber: 1,
            queueDate: yesterday,
            status: 'waiting'
        });

        const response = await request(app)
            .post('/api/queue/join')
            .send({ serviceId: service._id, existingTokenId: existing._id });

        expect(response.statusCode).toBe(201);
    });

    test('should ignore an invalid existingTokenId', async () => {
        const response = await request(app)
            .post('/api/queue/join')
            .send({ serviceId: service._id, existingTokenId: 'not-a-valid-id' });

        expect(response.statusCode).toBe(201);
    });

    test('should ignore a non-existent existingTokenId', async () => {
        const response = await request(app)
            .post('/api/queue/join')
            .send({
                serviceId: service._id,
                existingTokenId: new mongoose.Types.ObjectId()
            });

        expect(response.statusCode).toBe(201);
    });
});

describe('GET /api/queue/:serviceId', () => {
    test('should return an empty queue', async () => {
        const response = await request(app)
            .get(`/api/queue/${service._id}`);

        expect(response.statusCode).toBe(200);
        expect(response.body.success).toBe(true);
        expect(response.body.count).toBe(0);
        expect(response.body.data).toEqual([]);
    });

    test('should return today\'s tokens sorted by token number', async () => {
        const today = getToday();

        await Token.create({ service: service._id, tokenNumber: 3, queueDate: today });
        await Token.create({ service: service._id, tokenNumber: 1, queueDate: today });
        await Token.create({ service: service._id, tokenNumber: 2, queueDate: today });

        const response = await request(app)
            .get(`/api/queue/${service._id}`);

        expect(response.statusCode).toBe(200);
        expect(response.body.count).toBe(3);

        const numbers = response.body.data.map(t => t.tokenNumber);
        expect(numbers).toEqual([1, 2, 3]);
    });

    test('should not return tokens from another date', async () => {
        const yesterday = getToday();
        yesterday.setDate(yesterday.getDate() - 1);

        await Token.create({ service: service._id, tokenNumber: 1, queueDate: yesterday });

        const response = await request(app)
            .get(`/api/queue/${service._id}`);

        expect(response.body.count).toBe(0);
    });

    test('should reject an invalid service ID', async () => {
        const response = await request(app)
            .get('/api/queue/abc123');

        expect(response.statusCode).toBe(400);
    });

    test('should return 404 for a non-existent service', async () => {
        const response = await request(app)
            .get(`/api/queue/${new mongoose.Types.ObjectId()}`);

        expect(response.statusCode).toBe(404);
    });
});

describe('GET /api/queue/token/:tokenId', () => {
    test('should return token status and people ahead', async () => {
        const today = getToday();

        await Token.create({ service: service._id, tokenNumber: 1, queueDate: today });
        await Token.create({ service: service._id, tokenNumber: 2, queueDate: today });
        const third = await Token.create({
            service: service._id,
            tokenNumber: 3,
            queueDate: today
        });

        const response = await request(app)
            .get(`/api/queue/token/${third._id}`);

        expect(response.statusCode).toBe(200);
        expect(response.body.data.tokenNumber).toBe(3);
        expect(response.body.data.status).toBe('waiting');
        expect(response.body.data.peopleAhead).toBe(2);
    });

    test('should not count completed or cancelled tokens as people ahead', async () => {
        const today = getToday();

        await Token.create({
            service: service._id, tokenNumber: 1, queueDate: today, status: 'completed'
        });
        await Token.create({
            service: service._id, tokenNumber: 2, queueDate: today, status: 'waiting'
        });
        await Token.create({
            service: service._id, tokenNumber: 3, queueDate: today, status: 'cancelled'
        });
        const fourth = await Token.create({
            service: service._id, tokenNumber: 4, queueDate: today
        });

        const response = await request(app)
            .get(`/api/queue/token/${fourth._id}`);

        expect(response.body.data.peopleAhead).toBe(1);
    });

    test('should count a called token as a person ahead', async () => {
        const today = getToday();

        await Token.create({
            service: service._id, tokenNumber: 1, queueDate: today, status: 'called'
        });
        const second = await Token.create({
            service: service._id, tokenNumber: 2, queueDate: today
        });

        const response = await request(app)
            .get(`/api/queue/token/${second._id}`);

        expect(response.body.data.peopleAhead).toBe(1);
    });

    test('should reject an invalid token ID', async () => {
        const response = await request(app)
            .get('/api/queue/token/abc123');

        expect(response.statusCode).toBe(400);
    });

    test('should return 404 for a non-existent token', async () => {
        const response = await request(app)
            .get(`/api/queue/token/${new mongoose.Types.ObjectId()}`);

        expect(response.statusCode).toBe(404);
    });
});

describe('PATCH /api/queue/:tokenId/cancel', () => {
    test('should cancel a waiting token', async () => {
        const token = await Token.create({
            service: service._id,
            tokenNumber: 1,
            queueDate: getToday()
        });

        const response = await request(app)
            .patch(`/api/queue/${token._id}/cancel`);

        expect(response.statusCode).toBe(200);
        expect(response.body.data.status).toBe('cancelled');

        const updated = await Token.findById(token._id);
        expect(updated.status).toBe('cancelled');
    });

    test('should not cancel an already cancelled token', async () => {
        const token = await Token.create({
            service: service._id,
            tokenNumber: 1,
            queueDate: getToday(),
            status: 'cancelled'
        });

        const response = await request(app)
            .patch(`/api/queue/${token._id}/cancel`);

        expect(response.statusCode).toBe(400);
    });

    test('should not cancel a completed token', async () => {
        const token = await Token.create({
            service: service._id,
            tokenNumber: 1,
            queueDate: getToday(),
            status: 'completed'
        });

        const response = await request(app)
            .patch(`/api/queue/${token._id}/cancel`);

        expect(response.statusCode).toBe(400);
    });

    test('should not cancel a called token', async () => {
        const token = await Token.create({
            service: service._id,
            tokenNumber: 1,
            queueDate: getToday(),
            status: 'called'
        });

        const response = await request(app)
            .patch(`/api/queue/${token._id}/cancel`);

        expect(response.statusCode).toBe(400);
    });

    test('should reject an invalid token ID', async () => {
        const response = await request(app)
            .patch('/api/queue/abc123/cancel');

        expect(response.statusCode).toBe(400);
    });

    test('should return 404 for a non-existent token', async () => {
        const response = await request(app)
            .patch(`/api/queue/${new mongoose.Types.ObjectId()}/cancel`);

        expect(response.statusCode).toBe(404);
    });
});