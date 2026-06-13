const express = require('express');
const router = express.Router();
const { 
  createReservation,
  getUserReservations,
  getAllReservations,
  updateReservationStatus,
  cancelReservation,
  collectReservation
} = require('../controllers/reservationController');

// Create reservation (cart checkout)
router.post('/', createReservation);

// Get user's reservations
router.get('/user/:userId', getUserReservations);

// Admin routes
router.get('/', getAllReservations);
router.put('/:id/status', updateReservationStatus);
router.put('/:id/cancel', cancelReservation);
router.put('/:id/collect', collectReservation);

module.exports = router;
