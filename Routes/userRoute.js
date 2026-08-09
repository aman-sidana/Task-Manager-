const express = require('express');
const router = express.Router();
const userController = require("../Controller/userController");

router.post('/signUp', userController.signup);
router.post('/login', userController.login);
router.post('/forgetpassword', userController.forgetpassword);

module.exports = router;


