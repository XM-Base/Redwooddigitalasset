const express = require('express');
const router = express.Router();
const jwt = require('jsonwebtoken');

const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key-change-in-production';

// Mock user data storage
const users = new Map();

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

// Get user profile
router.get('/profile', authMiddleware, (req, res) => {
    try {
        const user = users.get(req.user.email);
        
        if (!user) {
            return res.status(404).json({
                success: false,
                message: 'User not found'
            });
        }

        res.json({
            success: true,
            data: {
                userId: user.userId,
                email: user.email,
                firstName: user.firstName,
                lastName: user.lastName,
                phone: user.phone,
                createdAt: user.createdAt,
                isVerified: user.isVerified,
                kycStatus: user.kycStatus
            }
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: 'Failed to get profile'
        });
    }
});

// Update user profile
router.put('/profile', authMiddleware, (req, res) => {
    try {
        const { firstName, lastName, phone } = req.body;
        const user = users.get(req.user.email);
        
        if (!user) {
            return res.status(404).json({
                success: false,
                message: 'User not found'
            });
        }

        if (firstName) user.firstName = firstName;
        if (lastName) user.lastName = lastName;
        if (phone) user.phone = phone;

        res.json({
            success: true,
            message: 'Profile updated successfully',
            data: {
                firstName: user.firstName,
                lastName: user.lastName,
                phone: user.phone
            }
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: 'Failed to update profile'
        });
    }
});

// Get user portfolio
router.get('/portfolio', authMiddleware, (req, res) => {
    try {
        const user = users.get(req.user.email);
        
        if (!user) {
            return res.status(404).json({
                success: false,
                message: 'User not found'
            });
        }

        const portfolio = user.portfolio || {};
        const totalValue = Object.values(portfolio).reduce((sum, coin) => sum + (coin.value || 0), 0);

        res.json({
            success: true,
            data: {
                portfolio,
                totalValue,
                currency: 'USD'
            }
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: 'Failed to get portfolio'
        });
    }
});

// Get user balances
router.get('/balances', authMiddleware, (req, res) => {
    try {
        const user = users.get(req.user.email);
        
        if (!user) {
            return res.status(404).json({
                success: false,
                message: 'User not found'
            });
        }

        res.json({
            success: true,
            data: user.balances || { USD: 0 }
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: 'Failed to get balances'
        });
    }
});

// Get KYC status
router.get('/kyc-status', authMiddleware, (req, res) => {
    try {
        const user = users.get(req.user.email);
        
        res.json({
            success: true,
            data: {
                status: user?.kycStatus || 'pending',
                requiredDocuments: ['id_proof', 'address_proof', 'selfie'],
                submittedDocuments: []
            }
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: 'Failed to get KYC status'
        });
    }
});

// Submit KYC documents
router.post('/kyc-submit', authMiddleware, (req, res) => {
    try {
        const { documents } = req.body;
        
        // In production, handle file uploads and verification
        res.json({
            success: true,
            message: 'KYC documents submitted successfully',
            data: {
                status: 'under_review',
                estimatedCompletion: '2-3 business days'
            }
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: 'Failed to submit KYC documents'
        });
    }
});

module.exports = router;
