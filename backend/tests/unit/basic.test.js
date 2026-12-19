
describe('Basic JavaScript tests', () => {

    test('addition should return 5', () => {
        expect(2 + 3).toBe(5);
    });

    test('QueueLess should be a string', () => {
        const appName = 'QueueLess';

        expect(typeof appName).toBe('string');
    });

});
