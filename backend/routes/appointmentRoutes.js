const express = require('express');
const router = express.Router();
const { bookAppointment, getUserAppointments, getBookedSlots, getAppointmentAvailability, cancelAppointment } = require('../controllers/appointmentController');

router.post('/', bookAppointment);
router.get('/availability', getAppointmentAvailability);
router.get('/booked-slots', getBookedSlots);
router.put('/:id/cancel', cancelAppointment);
router.get('/:userId', getUserAppointments);

module.exports = router;
