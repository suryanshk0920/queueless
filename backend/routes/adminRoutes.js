const express = require('express');

const router = express.Router();

const { callNextToken, completeToken, getAdminQueue } = require('../controllers/queueController');

router.get('/queue/:serviceId', getAdminQueue);
router.patch('/queue/:serviceId/next', callNextToken);
router.patch('/token/:tokenId/complete', completeToken);

module.exports = router;