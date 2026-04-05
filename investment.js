const express = require('express');
const router = express.Router();
const jwt = require('jsonwebtoken');
const { v4: uuidv4 } = require('uuid');

const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key-change-in-production';

// Mock investment storage
const investments = new Map();
const stakingPositions = new Map();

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

// Get available investment products
router.get('/products', authMiddleware, (req, res) => {
    try {
        const products = [
            {
                id: 'staking-btc',
                name: 'Bitcoin Staking',
                coin: 'BTC',
                apy: 3.5,
                minAmount: 0.001,
                lockupPeriod: 30,
                risk: 'low',
                description: 'Earn passive income by staking your Bitcoin'
            },
            {
                id: 'staking-eth',
                name: 'Ethereum Staking',
                coin: 'ETH',
                apy: 4.2,
                minAmount: 0.01,
                lockupPeriod: 30,
                risk: 'low',
                description: 'Stake ETH and earn rewards'
            },
            {
                id: 'flexible-usdt',
                name: 'USDT Flexible Savings',
                coin: 'USDT',
                apy: 6.5,
                minAmount: 10,
                lockupPeriod: 0,
                risk: 'low',
                description: 'No lock-up period, withdraw anytime'
            },
            {
                id: 'locked-usdc',
                name: 'USDC Fixed Term',
                coin: 'USDC',
                apy: 8.0,
                minAmount: 100,
                lockupPeriod: 90,
                risk: 'low',
                description: 'Higher returns with 90-day lock-up'
            },
            {
                id: 'defi-sol',
                name: 'Solana DeFi Yield',
                coin: 'SOL',
                apy: 12.5,
                minAmount: 1,
                lockupPeriod: 14,
                risk: 'medium',
                description: 'Participate in Solana DeFi protocols'
            },
            {
                id: 'liquidity-bnb',
                name: 'BNB Liquidity Mining',
                coin: 'BNB',
                apy: 15.0,
                minAmount: 0.5,
                lockupPeriod: 7,
                risk: 'medium',
                description: 'Provide liquidity and earn trading fees'
            }
        ];

        res.json({
            success: true,
            data: products
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: 'Failed to get investment products'
        });
    }
});

// Create investment/staking position
router.post('/stake', authMiddleware, (req, res) => {
    try {
        const { productId, coin, amount, duration } = req.body;
        const userId = req.user.userId;

        // Validation
        if (!productId || !coin || !amount) {
            return res.status(400).json({
                success: false,
                message: 'Missing required fields'
            });
        }

        const stakeId = 'STK' + uuidv4().replace(/-/g, '').substring(0, 12).toUpperCase();
        
        // Calculate estimated returns
        const products = {
            'staking-btc': { apy: 3.5 },
            'staking-eth': { apy: 4.2 },
            'flexible-usdt': { apy: 6.5 },
            'locked-usdc': { apy: 8.0 },
            'defi-sol': { apy: 12.5 },
            'liquidity-bnb': { apy: 15.0 }
        };

        const apy = products[productId]?.apy || 5.0;
        const dailyReturn = (parseFloat(amount) * (apy / 100)) / 365;

        const stake = {
            id: stakeId,
            userId,
            productId,
            coin,
            amount: parseFloat(amount),
            apy,
            status: 'active',
            createdAt: new Date().toISOString(),
            duration: duration || 30,
            estimatedDailyReturn: dailyReturn,
            totalEarned: 0,
            lastClaimed: new Date().toISOString()
        };

        stakingPositions.set(stakeId, stake);

        res.status(201).json({
            success: true,
            message: 'Staking position created successfully',
            data: stake
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: 'Failed to create staking position'
        });
    }
});

// Get user's staking positions
router.get('/positions', authMiddleware, (req, res) => {
    try {
        const userId = req.user.userId;
        
        const userPositions = Array.from(stakingPositions.values())
            .filter(pos => pos.userId === userId)
            .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

        // Calculate current earnings
        const positionsWithEarnings = userPositions.map(pos => {
            const daysStaked = Math.floor((Date.now() - new Date(pos.createdAt).getTime()) / (1000 * 60 * 60 * 24));
            const currentEarnings = daysStaked * pos.estimatedDailyReturn;
            
            return {
                ...pos,
                daysStaked,
                currentEarnings,
                totalValue: pos.amount + currentEarnings
            };
        });

        const totalStaked = positionsWithEarnings.reduce((sum, pos) => sum + pos.amount, 0);
        const totalEarnings = positionsWithEarnings.reduce((sum, pos) => sum + pos.currentEarnings, 0);

        res.json({
            success: true,
            data: {
                positions: positionsWithEarnings,
                summary: {
                    totalStaked,
                    totalEarnings,
                    activePositions: positionsWithEarnings.filter(p => p.status === 'active').length
                }
            }
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: 'Failed to get staking positions'
        });
    }
});

// Claim staking rewards
router.post('/claim/:id', authMiddleware, (req, res) => {
    try {
        const stake = stakingPositions.get(req.params.id);
        
        if (!stake || stake.userId !== req.user.userId) {
            return res.status(404).json({
                success: false,
                message: 'Staking position not found'
            });
        }

        const daysSinceLastClaim = Math.floor((Date.now() - new Date(stake.lastClaimed).getTime()) / (1000 * 60 * 60 * 24));
        const claimableAmount = daysSinceLastClaim * stake.estimatedDailyReturn;

        if (claimableAmount <= 0) {
            return res.status(400).json({
                success: false,
                message: 'No rewards available to claim'
            });
        }

        stake.totalEarned += claimableAmount;
        stake.lastClaimed = new Date().toISOString();

        res.json({
            success: true,
            message: 'Rewards claimed successfully',
            data: {
                claimedAmount: claimableAmount,
                totalEarned: stake.totalEarned
            }
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: 'Failed to claim rewards'
        });
    }
});

// Unstake/unsubscribe from investment
router.post('/unstake/:id', authMiddleware, (req, res) => {
    try {
        const stake = stakingPositions.get(req.params.id);
        
        if (!stake || stake.userId !== req.user.userId) {
            return res.status(404).json({
                success: false,
                message: 'Staking position not found'
            });
        }

        // Check if lockup period has passed
        const daysStaked = Math.floor((Date.now() - new Date(stake.createdAt).getTime()) / (1000 * 60 * 60 * 24));
        
        if (daysStaked < stake.duration) {
            return res.status(400).json({
                success: false,
                message: `Lockup period not completed. ${stake.duration - daysStaked} days remaining.`
            });
        }

        stake.status = 'unstaked';
        stake.unstakedAt = new Date().toISOString();

        res.json({
            success: true,
            message: 'Successfully unstaked',
            data: {
                returnedAmount: stake.amount,
                earnedAmount: stake.totalEarned
            }
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: 'Failed to unstake'
        });
    }
});

// Get investment performance/history
router.get('/performance', authMiddleware, (req, res) => {
    try {
        const userId = req.user.userId;
        
        // Mock performance data
        const performance = {
            totalInvested: 15000,
            totalReturns: 1250,
            roi: 8.33,
            monthlyPerformance: [
                { month: 'Jan', return: 2.1 },
                { month: 'Feb', return: 1.8 },
                { month: 'Mar', return: 2.5 },
                { month: 'Apr', return: 1.9 }
            ],
            byProduct: [
                { product: 'BTC Staking', invested: 5000, returns: 175 },
                { product: 'ETH Staking', invested: 3000, returns: 126 },
                { product: 'USDT Savings', invested: 7000, returns: 949 }
            ]
        };

        res.json({
            success: true,
            data: performance
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: 'Failed to get performance data'
        });
    }
});

module.exports = router;
