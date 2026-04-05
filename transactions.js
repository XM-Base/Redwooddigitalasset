const express = require('express');
const router = express.Router();
const jwt = require('jsonwebtoken');
const { v4: uuidv4 } = require('uuid');

const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key-change-in-production';

// Mock transaction storage
const transactions = new Map();
const deposits = new Map();
const withdrawals = new Map();

// Authentication middleware
const authMiddleware = (req, res, next) => {
    try {
        const token = req.headers.authorization?.split(' ')[1];
        
        if (!token) {
            return res.status(401).json({
                success: false,
                message: 'Access denied. No token provided.'
            });
        }

        const decoded = jwt.verify(token, JWT_SECRET);
        req.user = decoded;
        next();

    } catch (error) {
        res.status(401).json({
            success: false,
            message: 'Invalid token'
        });
    }
};

// Get all transactions
router.get('/', authMiddleware, (req, res) => {
    try {
        const userId = req.user.userId;
        const userTransactions = Array.from(transactions.values())
            .filter(tx => tx.userId === userId)
            .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));

        res.json({
            success: true,
            data: userTransactions
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: 'Failed to get transactions'
        });
    }
});

// Create deposit
router.post('/deposit', authMiddleware, (req, res) => {
    try {
        const { coin, network, amount, txid, fromAddress, toAddress } = req.body;
        const userId = req.user.userId;

        const depositId = 'DEP' + uuidv4().replace(/-/g, '').substring(0, 12).toUpperCase();
        
        const deposit = {
            id: depositId,
            userId,
            type: 'deposit',
            coin,
            network,
            amount: parseFloat(amount),
            txid,
            fromAddress,
            toAddress,
            status: 'pending',
            timestamp: new Date().toISOString(),
            confirmations: 0,
            requiredConfirmations: coin === 'BTC' ? 3 : 12
        };

        deposits.set(depositId, deposit);
        transactions.set(depositId, deposit);

        res.status(201).json({
            success: true,
            message: 'Deposit request created',
            data: deposit
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: 'Failed to create deposit'
        });
    }
});

// Get deposit status
router.get('/deposit/:id', authMiddleware, (req, res) => {
    try {
        const deposit = deposits.get(req.params.id);
        
        if (!deposit || deposit.userId !== req.user.userId) {
            return res.status(404).json({
                success: false,
                message: 'Deposit not found'
            });
        }

        res.json({
            success: true,
            data: deposit
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: 'Failed to get deposit status'
        });
    }
});

// Create withdrawal
router.post('/withdrawal', authMiddleware, (req, res) => {
    try {
        const { coin, network, amount, address, memo } = req.body;
        const userId = req.user.userId;

        // Validation
        if (!coin || !amount || !address) {
            return res.status(400).json({
                success: false,
                message: 'Missing required fields'
            });
        }

        const withdrawalId = 'WDR' + uuidv4().replace(/-/g, '').substring(0, 12).toUpperCase();
        
        const withdrawal = {
            id: withdrawalId,
            userId,
            type: 'withdrawal',
            coin,
            network,
            amount: parseFloat(amount),
            address,
            memo,
            status: 'pending_review',
            createdAt: new Date().toISOString(),
            releaseTime: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
            processedAt: null,
            txid: null
        };

        withdrawals.set(withdrawalId, withdrawal);
        transactions.set(withdrawalId, withdrawal);

        res.status(201).json({
            success: true,
            message: 'Withdrawal request created',
            data: withdrawal
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: 'Failed to create withdrawal'
        });
    }
});

// Get withdrawal status
router.get('/withdrawal/:id', authMiddleware, (req, res) => {
    try {
        const withdrawal = withdrawals.get(req.params.id);
        
        if (!withdrawal || withdrawal.userId !== req.user.userId) {
            return res.status(404).json({
                success: false,
                message: 'Withdrawal not found'
            });
        }

        // Calculate time remaining
        const releaseTime = new Date(withdrawal.releaseTime).getTime();
        const now = Date.now();
        const timeRemaining = Math.max(0, releaseTime - now);

        res.json({
            success: true,
            data: {
                ...withdrawal,
                timeRemaining
            }
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: 'Failed to get withdrawal status'
        });
    }
});

// Cancel withdrawal
router.post('/withdrawal/:id/cancel', authMiddleware, (req, res) => {
    try {
        const withdrawal = withdrawals.get(req.params.id);
        
        if (!withdrawal || withdrawal.userId !== req.user.userId) {
            return res.status(404).json({
                success: false,
                message: 'Withdrawal not found'
            });
        }

        if (withdrawal.status !== 'pending_review') {
            return res.status(400).json({
                success: false,
                message: 'Cannot cancel withdrawal at this stage'
            });
        }

        withdrawal.status = 'cancelled';
        withdrawal.cancelledAt = new Date().toISOString();

        res.json({
            success: true,
            message: 'Withdrawal cancelled successfully',
            data: withdrawal
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: 'Failed to cancel withdrawal'
        });
    }
});

// Get transaction history with filters
router.get('/history', authMiddleware, (req, res) => {
    try {
        const userId = req.user.userId;
        const { type, status, startDate, endDate, limit = 50, offset = 0 } = req.query;

        let userTransactions = Array.from(transactions.values())
            .filter(tx => tx.userId === userId);

        // Apply filters
        if (type) {
            userTransactions = userTransactions.filter(tx => tx.type === type);
        }
        if (status) {
            userTransactions = userTransactions.filter(tx => tx.status === status);
        }
        if (startDate) {
            userTransactions = userTransactions.filter(tx => new Date(tx.timestamp || tx.createdAt) >= new Date(startDate));
        }
        if (endDate) {
            userTransactions = userTransactions.filter(tx => new Date(tx.timestamp || tx.createdAt) <= new Date(endDate));
        }

        // Sort by date descending
        userTransactions.sort((a, b) => new Date(b.timestamp || b.createdAt) - new Date(a.timestamp || a.createdAt));

        // Pagination
        const total = userTransactions.length;
        const paginatedTransactions = userTransactions.slice(parseInt(offset), parseInt(offset) + parseInt(limit));

        res.json({
            success: true,
            data: {
                transactions: paginatedTransactions,
                pagination: {
                    total,
                    limit: parseInt(limit),
                    offset: parseInt(offset),
                    hasMore: total > parseInt(offset) + parseInt(limit)
                }
            }
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: 'Failed to get transaction history'
        });
    }
});

module.exports = router;
