/**
 * Authentication API Routes
 * Handles user login and authentication
 */

const express = require('express');
const router = express.Router();
const dataStore = require('../models/enhancedDataStore');

// In-memory user credentials (in production, use proper password hashing)
const userCredentials = {
    'john.smith@ryan.com': { password: 'password123', userId: 'USR001' },
    'sarah.johnson@ryan.com': { password: 'password123', userId: 'USR002' },
    'mike.davis@ryan.com': { password: 'password123', userId: 'USR003' },
    'emily.chen@ryan.com': { password: 'password123', userId: 'USR004' },
    'robert.wilson@ryan.com': { password: 'password123', userId: 'USR005' },
    'lisa.anderson@ryan.com': { password: 'password123', userId: 'USR006' },
    'david.brown@ryan.com': { password: 'password123', userId: 'USR007' },
    'jennifer.martinez@ryan.com': { password: 'password123', userId: 'USR008' },
    // Admin user
    'admin@ryan.com': { password: 'password123', userId: 'ADMIN001' }
};

// Admin user (not in regular users list)
const adminUser = {
    id: 'ADMIN001',
    name: 'Admin User',
    email: 'admin@ryan.com',
    role: 'System Admin',
    division: 'Administration'
};

/**
 * POST /api/auth/login
 * Authenticate user credentials
 */
router.post('/login', (req, res) => {
    try {
        const { email, password } = req.body;

        if (!email || !password) {
            return res.status(400).json({
                success: false,
                error: 'Email and password are required'
            });
        }

        // Check credentials
        const credentials = userCredentials[email.toLowerCase()];
        
        if (!credentials) {
            return res.status(401).json({
                success: false,
                error: 'Invalid email or password'
            });
        }

        if (credentials.password !== password) {
            return res.status(401).json({
                success: false,
                error: 'Invalid email or password'
            });
        }

        // Get user details
        let user;
        if (credentials.userId === 'ADMIN001') {
            user = adminUser;
        } else {
            user = dataStore.getUserById(credentials.userId);
            if (!user) {
                return res.status(404).json({
                    success: false,
                    error: 'User not found'
                });
            }
        }

        // Return user info (in production, would include JWT token)
        res.json({
            success: true,
            user: {
                id: user.id,
                name: user.name,
                email: user.email,
                role: user.role,
                division: user.division
            },
            message: 'Login successful'
        });

    } catch (error) {
        console.error('Login error:', error);
        res.status(500).json({
            success: false,
            error: 'Internal server error'
        });
    }
});

/**
 * POST /api/auth/logout
 * Logout user (client-side mostly)
 */
router.post('/logout', (req, res) => {
    res.json({
        success: true,
        message: 'Logout successful'
    });
});

/**
 * GET /api/auth/me
 * Get current user info from headers
 */
router.get('/me', (req, res) => {
    try {
        const userId = req.headers['x-user-id'];
        
        if (!userId) {
            return res.status(401).json({
                success: false,
                error: 'Not authenticated'
            });
        }

        let user;
        if (userId === 'ADMIN001') {
            user = adminUser;
        } else {
            user = dataStore.getUserById(userId);
        }

        if (!user) {
            return res.status(404).json({
                success: false,
                error: 'User not found'
            });
        }

        res.json({
            success: true,
            user: {
                id: user.id,
                name: user.name,
                email: user.email,
                role: user.role,
                division: user.division
            }
        });

    } catch (error) {
        console.error('Get user error:', error);
        res.status(500).json({
            success: false,
            error: 'Internal server error'
        });
    }
});

module.exports = router;
