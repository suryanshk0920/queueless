require('dotenv').config({ quiet: true });

const mongoose = require('mongoose');
const request = require('supertest');

const app = require('../../app');
const Service = require('../../models/Service');
const Token = require('../../models/Token');
const Counter = require('../../models/Counter');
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
    await Token.deleteMany({});
    await Counter.deleteMany({});

    const token = await createAdminToken();
    api = request.agent(app).set('Authorization', `Bearer ${token}`);
});

afterAll(async () => {
    await mongoose.connection.close();
});

describe('Full queue lifecycle', () => {
    test('join, call, complete and cancel work together', async () => {
        // 1. Create a service through the API
        const serviceRes = await api
            .post('/api/services')
            .send({ name: 'Printing Counter', description: 'Document printing' });

        expect(serviceRes.statusCode).toBe(201);
        const serviceId = serviceRes.body.data._id;

        // 2. Three customers join
        const ids = [];
        for (let i = 1; i <= 3; i++) {
            const joinRes = await api
                .post('/api/queue/join')
                .send({ serviceId });

            expect(joinRes.statusCode).toBe(201);
            expect(joinRes.body.data.tokenNumber).toBe(i);
            ids.push(joinRes.body.data._id);
        }
        const [token1Id, token2Id, token3Id] = ids;

        // 3. Queue shows 3 waiting tokens
        let queueRes = await api.get(`/api/queue/${serviceId}`);
        expect(queueRes.body.count).toBe(3);
        expect(queueRes.body.data.every(t => t.status === 'waiting')).toBe(true);

        // 4. Token 3 has 2 people ahead
        let statusRes = await api.get(`/api/queue/token/${token3Id}`);
        expect(statusRes.body.data.peopleAhead).toBe(2);

        // 5. Admin calls next: token 1 becomes called
        let nextRes = await api
            .patch(`/api/admin/queue/${serviceId}/next`);
        expect(nextRes.statusCode).toBe(200);
        expect(nextRes.body.data.tokenNumber).toBe(1);
        expect(nextRes.body.data.status).toBe('called');

        // 6. A called token still counts as ahead
        statusRes = await api.get(`/api/queue/token/${token3Id}`);
        expect(statusRes.body.data.peopleAhead).toBe(2);

        // 7. Admin completes token 1
        const completeRes = await api
            .patch(`/api/admin/token/${token1Id}/complete`);
        expect(completeRes.statusCode).toBe(200);
        expect(completeRes.body.data.status).toBe('completed');

        // 8. Completed token no longer counts as ahead
        statusRes = await api.get(`/api/queue/token/${token3Id}`);
        expect(statusRes.body.data.peopleAhead).toBe(1);

        // 9. Customer cancels token 2
        const cancelRes = await api
            .patch(`/api/queue/${token2Id}/cancel`);
        expect(cancelRes.statusCode).toBe(200);
        expect(cancelRes.body.data.status).toBe('cancelled');

        // 10. Admin calls next: token 2 is skipped, token 3 is called
        nextRes = await api
            .patch(`/api/admin/queue/${serviceId}/next`);
        expect(nextRes.statusCode).toBe(200);
        expect(nextRes.body.data.tokenNumber).toBe(3);

        // 11. Complete token 3
        const complete3Res = await api
            .patch(`/api/admin/token/${token3Id}/complete`);
        expect(complete3Res.statusCode).toBe(200);

        // 12. Nobody is waiting
        nextRes = await api
            .patch(`/api/admin/queue/${serviceId}/next`);
        expect(nextRes.statusCode).toBe(404);
        expect(nextRes.body.message).toBe('No waiting tokens');

        // 13. Final state of the queue
        queueRes = await api.get(`/api/queue/${serviceId}`);
        const statuses = queueRes.body.data.map(t => t.status);
        expect(statuses).toEqual(['completed', 'cancelled', 'completed']);
    });

    test('finished tokens cannot be changed again', async () => {
        const serviceRes = await api
            .post('/api/services')
            .send({ name: 'Library Helpdesk', description: 'Library assistance' });
        const serviceId = serviceRes.body.data._id;

        const joinRes = await api
            .post('/api/queue/join')
            .send({ serviceId });
        const tokenId = joinRes.body.data._id;

        // A waiting token cannot be completed
        let res = await api.patch(`/api/admin/token/${tokenId}/complete`);
        expect(res.statusCode).toBe(400);

        await api.patch(`/api/admin/queue/${serviceId}/next`);
        await api.patch(`/api/admin/token/${tokenId}/complete`);

        // A completed token cannot be completed again or cancelled
        res = await api.patch(`/api/admin/token/${tokenId}/complete`);
        expect(res.statusCode).toBe(400);

        res = await api.patch(`/api/queue/${tokenId}/cancel`);
        expect(res.statusCode).toBe(400);
    });
});