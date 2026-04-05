const express = require('express');
const router = express.Router();
const jwt = require('jsonwebtoken');

const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key-change-in-production';
const ADMIN_TOKEN = process.env.ADMIN_TOKEN || 'admin-secret-token';

// Mock admin data
const adminUsers = new Set(['admin@redwooddigitalasset.com']);
const pendingDeposits = new Map();
const pendingWithdrawals = new Map();

// Admin authentication middleware
const adminMiddleware = (req, res, next) => {
    try {
        const token = req.headers.authorization?.split(' ')[1];
        
        if (!token) {
            return res.status(401).json({
                success: false,
                message: 'Access denied. No token provided.'
            });
        }

        // Check for admin token
        if (token === ADMIN_TOKEN) {
            req.isAdmin = true;
            return next();
        }

        const decoded = jwt.verify(token, JWT_SECRET);
        
        if (!adminUsers.has(decoded.email)) {
            return res.status(403).json({
                success: false,
                message: 'Access denied. Admin privileges required.'
            });
        }

        req.user = decoded;
        req.isAdmin = true;
        next();

    } catch (error) {
        res.status(401).json({
            success: false,
            message: 'Invalid token'
        });
    }
};

// Admin login
router.post('/login', (req, res) => {
    try {
        const { email, password, adminKey } = req.body;

        // Simple admin authentication (use proper auth in production)
        if (adminKey !== process.env.ADMIN_KEY && adminKey !== 'redwood-admin-2024') {
            return res.status(401).json({
                success: false,
                message: 'Invalid admin credentials'
            });
        }

        if (!adminUsers.has(email)) {
            return res.status(403).json({
                success: false,
                message: 'Not authorized as admin'
            });
        }

        const token = jwt.sign(
            { email, isAdmin: true },
            JWT_SECRET,
            { expiresIn: '24h' }
        );

        res.json({
            success: true,
            message: 'Admin login successful',
            data: { token, email }
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: 'Admin login failed'
        });
    }
});

// Get dashboard stats
router.get('/stats', adminMiddleware, (req, res) => {
    try {
        const stats = {
            users: {
                total: 1247,
                newToday: 23,
                active: 892
            },
            deposits: {
                total: 456,
                pending: 12,
                totalVolume: 2847500
            },
            withdrawals: {
                total: 234,
                pending: 8,
                totalVolume: 1234500
            },
            investments: {
                totalStaked: 5678900,
                activePositions: 345
            },
            revenue: {
                daily: 12500,
                weekly: 87500,
                monthly: 345000
            }
        };

        res.json({
            success: true,
            data: stats
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: 'Failed to get stats'
        });
    }
});

// Get pending deposits
router.get('/deposits/pending', adminMiddleware, (req, res) => {
    try {
        const { limit = 50, offset = 0 } = req.query;
        
        const pending = Array.from(pendingDeposits.values())
            .filter(d => d.status === 'pending')
            .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));

        const total = pending.length;
        const paginated = pending.slice(parseInt(offset), parseInt(offset) + parseInt(limit));

        res.json({
            success: true,
            data: {
                deposits: paginated,
                pagination: {
                    total,
                    limit: parseInt(limit),
                    offset: parseInt(offset)
                }
            }
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: 'Failed to get pending deposits'
        });
    }
});

// Approve deposit
router.post('/deposits/:id/approve', adminMiddleware, (req, res) => {
    try {
        const deposit = pendingDeposits.get(req.params.id);
        
        if (!deposit) {
            return res.status(404).json({
                success: false,
                message: 'Deposit not found'
            });
        }

        deposit.status = 'completed';
        deposit.approvedAt = new Date().toISOString();
        deposit.approvedBy = req.user?.email || 'admin';

        res.json({
            success: true,
            message: 'Deposit approved successfully',
            data: deposit
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: 'Failed to approve deposit'
        });
    }
});

// Reject deposit
router.post('/deposits/:id/reject', adminMiddleware, (req, res) => {
    try {
        const { reason } = req.body;
        const deposit = pendingDeposits.get(req.params.id);
        
        if (!deposit) {
            return res.status(404).json({
                success: false,
                message: 'Deposit not found'
            });
        }

        deposit.status = 'rejected';
        deposit.rejectedAt = new Date().toISOString();
        deposit.rejectedBy = req.user?.email || 'admin';
        deposit.rejectionReason = reason || 'No reason provided';

        res.json({
            success: true,
            message: 'Deposit rejected',
            data: deposit
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: 'Failed to reject deposit'
        });
    }
});

// Get pending withdrawals
router.get('/withdrawals/pending', adminMiddleware, (req, res) => {
    try {
        const { limit = 50, offset = 0 } = req.query;
        
        const pending = Array.from(pendingWithdrawals.values())
            .filter(w => w.status === 'pending_review' || w.status === 'pending')
            .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

        const total = pending.length;
        const paginated = pending.slice(parseInt(offset), parseInt(offset) + parseInt(limit));

        res.json({
            success: true,
            data: {
                withdrawals: paginated,
                pagination: {
                    total,
                    limit: parseInt(limit),
                    offset: parseInt(offset)
                }
            }
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: 'Failed to get pending withdrawals'
        });
    }
});

// Approve withdrawal
router.post('/withdrawals/:id/approve', adminMiddleware, (req, res) => {
    try {
        const withdrawal = pendingWithdrawals.get(req.params.id);
        
        if (!withdrawal) {
            return res.status(404).json({
                success: false,
                message: 'Withdrawal not found'
            });
        }

        withdrawal.status = 'processing';
        withdrawal.approvedAt = new Date().toISOString();
        withdrawal.approvedBy = req.user?.email || 'admin';

        res.json({
            success: true,
            message: 'Withdrawal approved and processing',
            data: withdrawal
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: 'Failed to approve withdrawal'
        });
    }
});

// Complete withdrawal (mark as sent)
router.post('/withdrawals/:id/complete', adminMiddleware, (req, res) => {
    try {
        const { txid } = req.body;
        const withdrawal = pendingWithdrawals.get(req.params.id);
        
        if (!withdrawal) {
            return res.status(404).json({
                success: false,
                message: 'Withdrawal not found'
            });
        }

        withdrawal.status = 'completed';
        withdrawal.txid = txid;
        withdrawal.completedAt = new Date().toISOString();

        res.json({
            success: true,
            message: 'Withdrawal completed',
            data: withdrawal
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: 'Failed to complete withdrawal'
        });
    }
});

// Get all users
router.get('/users', adminMiddleware, (req, res) => {
    try {
        const { search, status, limit = 50, offset = 0 } = req.query;
        
        // Mock user list
        const users = [
            {
                userId: 'RWD123456789',
                email: 'user1@example.com',
                firstName: 'John',
                lastName: 'Doe',
                status: 'active',
                kycStatus: 'verified',
                createdAt: '2024-01-15T10:30:00Z',
                balance: 15000
            },
            {
                userId: 'RWD987654321',
                email: 'user2@example.com',
                firstName: 'Jane',
                lastName: 'Smith',
                status: 'active',
                kycStatus: 'pending',
                createdAt: '2024-03-20T14:45:00Z',
                balance: 5000
            }
        ];

        res.json({
            success: true,
            data: {
                users,
                pagination: {
                    total: 1247,
                    limit: parseInt(limit),
                    offset: parseInt(offset)
                }
            }
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: 'Failed to get users'
        });
    }
});

// Get user details
router.get('/users/:id', adminMiddleware, (req, res) => {
    try {
        // Mock user details
        const user = {
            userId: req.params.id,
            email: 'user@example.com',
            firstName: 'John',
            lastName: 'Doe',
            phone: '+1 555-0123',
            status: 'active',
            kycStatus: 'verified',
            createdAt: '2024-01-15T10:30:00Z',
            portfolio: {
                BTC: { amount: 0.5, value: 15000 },
                ETH: { amount: 2.5, value: 6000 }
            },
            transactions: []
        };

        res.json({
            success: true,
            data: user
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: 'Failed to get user details'
        });
    }
});

// Update user status
router.put('/users/:id/status', adminMiddleware, (req, res) => {
    try {
        const { status } = req.body;
        
        res.json({
            success: true,
            message: `User status updated to ${status}`,
            data: { userId: req.params.id, status }
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: 'Failed to update user status'
        });
    }
});

module.exports = router;
