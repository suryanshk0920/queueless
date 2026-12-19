
const express = require('express');
const router = express.Router();

const { joinQueue, getQueue, getTokenStatus, cancelToken } = require('../controllers/queueController');

router.post('/join', joinQueue);
router.get('/token/:tokenId', getTokenStatus);
router.get('/:serviceId', getQueue);
router.patch('/:tokenId/cancel', cancelToken);


module.exports = router;
