const express = require('express');
const router = express.Router();
const axios = require('axios');

// CoinGecko API configuration
const COINGECKO_API = 'https://api.coingecko.com/api/v3';

// Cache for market data
let priceCache = new Map();
let cacheExpiry = new Map();
const CACHE_DURATION = 30000; // 30 seconds

// Get cached price or fetch new
async function getCachedPrice(coinId) {
    const now = Date.now();
    if (priceCache.has(coinId) && cacheExpiry.get(coinId) > now) {
        return priceCache.get(coinId);
    }
    return null;
}

// Get all cryptocurrency prices
router.get('/prices', async (req, res) => {
    try {
        const { ids, vs_currency = 'usd' } = req.query;
        
        const coinIds = ids || 'bitcoin,ethereum,tether,binancecoin,solana,ripple,cardano,dogecoin,tron,polkadot,chainlink';
        
        const response = await axios.get(`${COINGECKO_API}/simple/price`, {
            params: {
                ids: coinIds,
                vs_currencies: vs_currency,
                include_24hr_change: true,
                include_24hr_vol: true,
                include_market_cap: true
            },
            timeout: 10000
        });

        // Format response
        const prices = {};
        Object.entries(response.data).forEach(([id, data]) => {
            prices[id] = {
                usd: data[vs_currency],
                usd_24h_change: data[`${vs_currency}_24h_change`],
                usd_24h_vol: data[`${vs_currency}_24h_vol`],
                usd_market_cap: data[`${vs_currency}_market_cap`]
            };
        });

        res.json({
            success: true,
            data: prices,
            timestamp: new Date().toISOString()
        });

    } catch (error) {
        console.error('Price fetch error:', error.message);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch prices',
            error: error.message
        });
    }
});

// Get trending coins
router.get('/trending', async (req, res) => {
    try {
        const response = await axios.get(`${COINGECKO_API}/search/trending`, {
            timeout: 10000
        });

        res.json({
            success: true,
            data: response.data.coins.slice(0, 10)
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: 'Failed to fetch trending coins'
        });
    }
});

// Get global market data
router.get('/global', async (req, res) => {
    try {
        const response = await axios.get(`${COINGECKO_API}/global`, {
            timeout: 10000
        });

        res.json({
            success: true,
            data: response.data.data
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: 'Failed to fetch global market data'
        });
    }
});

// Get coin details
router.get('/coin/:id', async (req, res) => {
    try {
        const { id } = req.params;
        
        const response = await axios.get(`${COINGECKO_API}/coins/${id}`, {
            params: {
                localization: false,
                tickers: false,
                market_data: true,
                community_data: false,
                developer_data: false
            },
            timeout: 10000
        });

        const coin = response.data;
        
        res.json({
            success: true,
            data: {
                id: coin.id,
                symbol: coin.symbol,
                name: coin.name,
                image: coin.image.large,
                description: coin.description.en,
                current_price: coin.market_data.current_price,
                price_change_24h: coin.market_data.price_change_percentage_24h,
                market_cap: coin.market_data.market_cap,
                total_volume: coin.market_data.total_volume,
                circulating_supply: coin.market_data.circulating_supply,
                total_supply: coin.market_data.total_supply,
                max_supply: coin.market_data.max_supply,
                ath: coin.market_data.ath,
                atl: coin.market_data.atl
            }
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: 'Failed to fetch coin details'
        });
    }
});

// Get coin market chart
router.get('/coin/:id/chart', async (req, res) => {
    try {
        const { id } = req.params;
        const { days = 7, vs_currency = 'usd' } = req.query;
        
        const response = await axios.get(`${COINGECKO_API}/coins/${id}/market_chart`, {
            params: {
                vs_currency,
                days
            },
            timeout: 10000
        });

        res.json({
            success: true,
            data: {
                prices: response.data.prices,
                market_caps: response.data.market_caps,
                total_volumes: response.data.total_volumes
            }
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: 'Failed to fetch chart data'
        });
    }
});

// Search coins
router.get('/search', async (req, res) => {
    try {
        const { query } = req.query;
        
        if (!query) {
            return res.status(400).json({
                success: false,
                message: 'Query parameter required'
            });
        }
        
        const response = await axios.get(`${COINGECKO_API}/search`, {
            params: { query },
            timeout: 10000
        });

        res.json({
            success: true,
            data: response.data.coins.slice(0, 20)
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: 'Failed to search coins'
        });
    }
});

// Get exchange rates
router.get('/exchange-rates', async (req, res) => {
    try {
        const response = await axios.get(`${COINGECKO_API}/exchange_rates`, {
            timeout: 10000
        });

        res.json({
            success: true,
            data: response.data.rates
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: 'Failed to fetch exchange rates'
        });
    }
});

module.exports = router;
